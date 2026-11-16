import { db } from '../../db/knex.js';

export function toEnrollment(row) {
  if (!row) return null;
  const result = {
    id: row.id,
    studentId: row.student_id,
    classId: row.class_id,
    status: row.status,
    enrolledAt: row.enrolled_at,
    enrolledBy: row.enrolled_by ?? null,
    withdrawnAt: row.withdrawn_at ?? null,
    withdrawnBy: row.withdrawn_by ?? null,
  };
  if (row.student_user_code !== undefined) {
    result.student = {
      id: row.student_id,
      userCode: row.student_user_code,
      name: row.student_name,
      email: row.student_email,
      status: row.student_status,
    };
  }
  if (row.class_code !== undefined) {
    result.class = {
      id: row.class_id,
      code: row.class_code,
      name: row.class_name,
      academicPeriod: row.class_academic_period,
      campusId: row.class_campus_id,
      status: row.class_status,
    };
  }
  return result;
}

/** Enrolments joined with student and class details. */
export function detailedQuery(conn = db) {
  return conn('enrollments')
    .select(
      'enrollments.*',
      'student.user_code as student_user_code',
      'student.name as student_name',
      'student.email as student_email',
      'student.status as student_status',
      'subject_classes.code as class_code',
      'subject_classes.name as class_name',
      'subject_classes.academic_period as class_academic_period',
      'subject_classes.campus_id as class_campus_id',
      'subject_classes.status as class_status',
    )
    .join('users as student', 'student.id', 'enrollments.student_id')
    .join('subject_classes', 'subject_classes.id', 'enrollments.class_id');
}

export function findDetailedById(id, conn = db) {
  return detailedQuery(conn).where('enrollments.id', id).first();
}

export function findRawById(id, conn = db, { forUpdate = false } = {}) {
  const query = conn('enrollments').where({ id }).first();
  return forUpdate ? query.forUpdate() : query;
}

export function activeStudentIdsInClass(classId, studentIds, conn = db) {
  return conn('enrollments')
    .whereIn('student_id', studentIds)
    .andWhere({ class_id: classId, status: 'active' })
    .pluck('student_id');
}

export async function insert(values, conn = db) {
  const [id] = await conn('enrollments').insert(values);
  return id;
}

export function update(id, values, conn = db) {
  return conn('enrollments')
    .where({ id })
    .update({ ...values, updated_at: conn.fn.now(3) });
}

export function isActivelyEnrolled(studentId, classId, conn = db) {
  return conn('enrollments')
    .where({ student_id: studentId, class_id: classId, status: 'active' })
    .first('id')
    .then(Boolean);
}
