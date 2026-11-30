/**
 * EnrollmentService (Design Spec 3.2.3). Enrolment decides what each student can see, so
 * other components check it (through the ScopeGuard) before showing class content.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { paginate } from '../../lib/pagination.js';
import { ROLES } from '../access/roles.js';
import {
  assertClassWritable,
  canAdministerCampus,
  getAuthorizedClass,
  scopeToAdminCampuses,
} from '../access/scope.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as classModel from '../classes/class.model.js';
import * as userModel from '../users/user.model.js';
import * as enrollmentModel from './enrollment.model.js';

/** Student ids (from `studentIds`) holding an active "student" grant for the campus. */
async function studentsGrantedCampus(studentIds, campusId, conn) {
  const ids = await conn('campus_access')
    .whereIn('user_id', studentIds)
    .andWhere({ campus_id: campusId, access_role: ROLES.STUDENT, status: 'active' })
    .pluck('user_id');
  return new Set(ids);
}

/**
 * Checks each student can be enrolled in the class. A student outside the caller's
 * campuses is reported as NOT_FOUND, exactly like an id that does not exist.
 */
async function findEnrollmentProblems(actor, classRow, studentIds, conn) {
  const rows = await userModel.findManyByIds(studentIds, conn);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const granted = await studentsGrantedCampus(studentIds, classRow.campus_id, conn);
  const problems = [];
  for (const studentId of studentIds) {
    const row = byId.get(studentId);
    const visible = row && (canAdministerCampus(actor, row.campus_id) || granted.has(studentId));
    let reason = null;
    if (!visible) reason = 'NOT_FOUND';
    else if (row.role !== ROLES.STUDENT) reason = 'NOT_A_STUDENT';
    else if (row.status !== 'active') reason = 'INACTIVE_ACCOUNT';
    else if (row.campus_id !== classRow.campus_id && !granted.has(studentId)) reason = 'CAMPUS_MISMATCH';
    if (reason) problems.push({ studentId, reason });
  }
  return problems;
}

/**
 * Enrols one or more students. Students already actively enrolled are skipped instead of
 * failing the request; any invalid student rejects the whole request so nothing is half-done.
 */
export async function enrollStudents(actor, { classId, studentIds }, { ip }) {
  const uniqueIds = [...new Set(studentIds)];
  return db.transaction(async (trx) => {
    await getAuthorizedClass(actor, classId, 'manage', trx);
    const classRow = await classModel.findRawById(classId, trx, { forUpdate: true });
    assertClassWritable(classRow);

    const problems = await findEnrollmentProblems(actor, classRow, uniqueIds, trx);
    if (problems.length > 0) {
      throw new BadRequestError('INVALID_STUDENTS', 'Some students cannot be enrolled in this class.', problems);
    }

    const alreadyActive = new Set(await enrollmentModel.activeStudentIdsInClass(classId, uniqueIds, trx));
    const enrolled = [];
    const skipped = [];
    for (const studentId of uniqueIds) {
      if (alreadyActive.has(studentId)) {
        skipped.push({ studentId, reason: 'ALREADY_ENROLLED' });
        continue;
      }
      try {
        const enrollmentId = await enrollmentModel.insert(
          { student_id: studentId, class_id: classId, enrolled_by: actor.id },
          trx,
        );
        enrolled.push({ enrollmentId, studentId });
      } catch (error) {
        // A concurrent request enrolled the same student; the unique index caught it.
        if (error.code !== 'ER_DUP_ENTRY') throw error;
        skipped.push({ studentId, reason: 'ALREADY_ENROLLED' });
      }
    }

    if (enrolled.length > 0) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.ENROLLMENTS_CREATED,
        recordType: 'class',
        recordId: classId,
        campusId: classRow.campus_id,
        newValue: { enrolled, skipped },
        ip,
      });
    }
    return { classId, enrolled, skipped };
  });
}

async function loadEnrollmentForAdmin(actor, enrollmentId, conn, { forUpdate = false } = {}) {
  const enrollment = await enrollmentModel.findRawById(enrollmentId, conn, { forUpdate });
  if (!enrollment) throw new NotFoundError('Enrollment');
  const classRow = await classModel.findRawById(enrollment.class_id, conn);
  if (!canAdministerCampus(actor, classRow.campus_id)) throw new ScopeDeniedError('Enrollment');
  return { enrollment, classRow };
}

export async function getEnrollment(actor, enrollmentId) {
  await loadEnrollmentForAdmin(actor, enrollmentId, db);
  return enrollmentModel.toEnrollment(await enrollmentModel.findDetailedById(enrollmentId));
}

/** Withdraws or reactivates an enrolment. Withdrawal removes class access immediately. */
export async function updateEnrollmentStatus(actor, enrollmentId, { status }, { ip }) {
  await db.transaction(async (trx) => {
    const { enrollment, classRow } = await loadEnrollmentForAdmin(actor, enrollmentId, trx, { forUpdate: true });
    assertClassWritable(classRow);
    if (enrollment.status === status) return;

    if (status === 'active') {
      const problems = await findEnrollmentProblems(actor, classRow, [enrollment.student_id], trx);
      if (problems.length > 0) {
        throw new BadRequestError('INVALID_STUDENTS', 'This student can no longer be enrolled in this class.', problems);
      }
    }
    const updates =
      status === 'withdrawn'
        ? { status, withdrawn_at: trx.fn.now(3), withdrawn_by: actor.id }
        : { status, withdrawn_at: null, withdrawn_by: null };
    try {
      await enrollmentModel.update(enrollmentId, updates, trx);
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      throw new ConflictError('ALREADY_ENROLLED', 'The student already has an active enrolment in this class.');
    }
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.ENROLLMENT_UPDATED,
      recordType: 'enrollment',
      recordId: enrollmentId,
      campusId: classRow.campus_id,
      oldValue: { status: enrollment.status },
      newValue: { status },
      ip,
    });
  });
  return getEnrollment(actor, enrollmentId);
}

export function listEnrollments(actor, filters) {
  const query = enrollmentModel.detailedQuery();
  scopeToAdminCampuses(query, actor, 'subject_classes.campus_id');
  if (filters.classId) query.where('enrollments.class_id', filters.classId);
  if (filters.studentId) query.where('enrollments.student_id', filters.studentId);
  if (filters.campusId) query.where('subject_classes.campus_id', filters.campusId);
  if (filters.academicPeriod) query.where('subject_classes.academic_period', filters.academicPeriod);
  if (filters.status) query.where('enrollments.status', filters.status);
  return paginate(query, filters, {
    orderBy: [{ column: 'enrollments.enrolled_at', order: 'desc' }, { column: 'enrollments.id', order: 'desc' }],
    map: enrollmentModel.toEnrollment,
  });
}
