/**
 * ClassService (Design Spec 3.2.3): subject classes, each on exactly one campus with an
 * assigned teacher. Archived classes are read-only but keep all their history.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError } from '../../lib/errors.js';
import { paginate } from '../../lib/pagination.js';
import { ROLES } from '../access/roles.js';
import {
  assertCanAdministerCampus,
  assertClassWritable,
  campusIdsFor,
  getAuthorizedClass,
  scopeToAdminCampuses,
  teacherCanTeachOnCampus,
} from '../access/scope.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as campusModel from '../campuses/campus.model.js';
import * as enrollmentModel from '../enrollments/enrollment.model.js';
import * as campusAccessModel from '../users/campusAccess.model.js';
import * as userModel from '../users/user.model.js';
import * as classModel from './class.model.js';

const INVALID_TEACHER_MESSAGE = 'The assigned teacher must be an active teacher account authorised for this campus.';

/** The teacher must be an active teacher on the class's campus, or explicitly granted it. */
async function assertEligibleTeacher(teacherId, campusId, conn) {
  const row = await userModel.findById(teacherId, conn);
  let eligible = Boolean(row) && row.role === ROLES.TEACHER && row.status === 'active';
  if (eligible) {
    const grants = await campusAccessModel.activeGrantsForUser(row.id, conn);
    const teacher = {
      campusId: row.campus_id,
      campusAccess: grants.map((grant) => ({ campusId: grant.campus_id, accessRole: grant.access_role })),
    };
    eligible = teacherCanTeachOnCampus(teacher, campusId);
  }
  if (!eligible) {
    throw new BadRequestError('INVALID_TEACHER', INVALID_TEACHER_MESSAGE, [
      { path: 'teacherId', message: INVALID_TEACHER_MESSAGE },
    ]);
  }
}

async function assertCodeAvailable({ code, academicPeriod, excludeId }, conn) {
  if (await classModel.codeTaken({ code, academicPeriod, excludeId }, conn)) {
    throw new ConflictError('CLASS_CODE_TAKEN', `Class code ${code} is already used in ${academicPeriod}.`);
  }
}

function snapshot(row) {
  return {
    campusId: row.campus_id,
    teacherId: row.teacher_id,
    code: row.code,
    name: row.name,
    subject: row.subject,
    academicPeriod: row.academic_period,
    status: row.status,
  };
}

export async function createClass(input, { actor, ip }) {
  assertCanAdministerCampus(actor, input.campusId);
  const id = await db.transaction(async (trx) => {
    if (!(await campusModel.findById(input.campusId, trx))) {
      throw new BadRequestError('INVALID_CAMPUS', 'The selected campus does not exist.');
    }
    await assertEligibleTeacher(input.teacherId, input.campusId, trx);
    await assertCodeAvailable(input, trx);
    const classId = await classModel.insert(
      {
        campus_id: input.campusId,
        teacher_id: input.teacherId,
        code: input.code,
        name: input.name,
        subject: input.subject,
        academic_period: input.academicPeriod,
        created_by: actor.id,
      },
      trx,
    );
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.CLASS_CREATED,
      recordType: 'class',
      recordId: classId,
      campusId: input.campusId,
      newValue: snapshot(await classModel.findRawById(classId, trx)),
      ip,
    });
    return classId;
  });
  return classModel.toClass(await classModel.findById(id));
}

export function listClasses(actor, filters) {
  const query = classModel.withEnrollmentCount(classModel.baseQuery());
  scopeToAdminCampuses(query, actor, 'subject_classes.campus_id');
  if (filters.campusId) query.where('subject_classes.campus_id', filters.campusId);
  if (filters.academicPeriod) query.where('subject_classes.academic_period', filters.academicPeriod);
  if (filters.status) query.where('subject_classes.status', filters.status);
  if (filters.teacherId) query.where('subject_classes.teacher_id', filters.teacherId);
  if (filters.q) {
    const like = `%${filters.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    query.where((qb) =>
      qb
        .whereILike('subject_classes.name', like)
        .orWhereILike('subject_classes.code', like)
        .orWhereILike('subject_classes.subject', like),
    );
  }
  return paginate(query, filters, {
    orderBy: [
      { column: 'subject_classes.academic_period', order: 'desc' },
      { column: 'subject_classes.code' },
      { column: 'subject_classes.id' },
    ],
    map: classModel.toClass,
  });
}

export async function getClass(actor, classId) {
  const cls = await getAuthorizedClass(actor, classId, 'view');
  if (actor.role === ROLES.STUDENT) return cls;
  const row = await classModel.withEnrollmentCount(classModel.baseQuery()).where('subject_classes.id', classId).first();
  return classModel.toClass(row);
}

export async function updateClass(actor, classId, changes, { ip }) {
  await db.transaction(async (trx) => {
    await getAuthorizedClass(actor, classId, 'manage', trx);
    const before = await classModel.findRawById(classId, trx, { forUpdate: true });
    assertClassWritable(before);

    const updates = {};
    for (const [key, column] of [
      ['name', 'name'],
      ['subject', 'subject'],
      ['code', 'code'],
      ['academicPeriod', 'academic_period'],
      ['teacherId', 'teacher_id'],
    ]) {
      if (changes[key] !== undefined && changes[key] !== before[column]) updates[column] = changes[key];
    }
    if (Object.keys(updates).length === 0) return;

    if (updates.teacher_id !== undefined) await assertEligibleTeacher(updates.teacher_id, before.campus_id, trx);
    if (updates.code !== undefined || updates.academic_period !== undefined) {
      await assertCodeAvailable(
        {
          code: updates.code ?? before.code,
          academicPeriod: updates.academic_period ?? before.academic_period,
          excludeId: before.id,
        },
        trx,
      );
    }
    await classModel.update(classId, updates, trx);
    const after = await classModel.findRawById(classId, trx);
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.CLASS_UPDATED,
      recordType: 'class',
      recordId: classId,
      campusId: before.campus_id,
      oldValue: snapshot(before),
      newValue: snapshot(after),
      ip,
    });
  });
  return getClass(actor, classId);
}

export async function archiveClass(actor, classId, { ip }) {
  await db.transaction(async (trx) => {
    await getAuthorizedClass(actor, classId, 'manage', trx);
    const before = await classModel.findRawById(classId, trx, { forUpdate: true });
    assertClassWritable(before);
    await classModel.update(classId, { status: 'archived', archived_at: trx.fn.now(3) }, trx);
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.CLASS_ARCHIVED,
      recordType: 'class',
      recordId: classId,
      campusId: before.campus_id,
      oldValue: { status: before.status },
      newValue: { status: 'archived' },
      ip,
    });
  });
  return getClass(actor, classId);
}

/** Class roster for administrators and the assigned teacher. */
export async function listClassStudents(actor, classId, { status }) {
  await getAuthorizedClass(actor, classId, 'teach');
  const query = enrollmentModel.detailedQuery().where('enrollments.class_id', classId);
  if (status !== 'all') query.where('enrollments.status', status);
  const rows = await query.orderBy([{ column: 'student.name' }, { column: 'enrollments.id' }]);
  return rows.map((row) => {
    const enrollment = enrollmentModel.toEnrollment(row);
    delete enrollment.class;
    return enrollment;
  });
}

/** Classes the caller teaches (teachers) or is actively enrolled in (students). REQ-28, REQ-34. */
export async function listMyClasses(user, { status }) {
  const query = classModel.baseQuery();
  if (user.role === ROLES.TEACHER) {
    classModel.withEnrollmentCount(query);
    query
      .where('subject_classes.teacher_id', user.id)
      .whereIn('subject_classes.campus_id', campusIdsFor(user, ROLES.TEACHER));
  } else {
    query
      .join('enrollments', 'enrollments.class_id', 'subject_classes.id')
      .where({ 'enrollments.student_id': user.id, 'enrollments.status': 'active' });
  }
  if (status !== 'all') query.where('subject_classes.status', status);
  const rows = await query.orderBy([
    { column: 'subject_classes.academic_period', order: 'desc' },
    { column: 'subject_classes.name' },
  ]);
  return rows.map(classModel.toClass);
}
