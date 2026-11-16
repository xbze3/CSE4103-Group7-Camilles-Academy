import { db } from '../../db/knex.js';
import { toUserSummary } from '../users/user.model.js';

const COLUMNS = [
  'subject_classes.*',
  'campuses.code as campus_code',
  'campuses.name as campus_name',
  'teacher.id as teacher_id',
  'teacher.user_code as teacher_user_code',
  'teacher.name as teacher_name',
];

export function toClass(row) {
  if (!row) return null;
  const result = {
    id: row.id,
    code: row.code,
    name: row.name,
    subject: row.subject,
    academicPeriod: row.academic_period,
    status: row.status,
    campus: { id: row.campus_id, code: row.campus_code, name: row.campus_name },
    teacher: toUserSummary(row, 'teacher_'),
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (row.active_enrollments !== undefined) {
    result.activeEnrollments = Number(row.active_enrollments);
  }
  return result;
}

/** Base query joining campus and teacher; callers add filters, scope and pagination. */
export function baseQuery(conn = db) {
  return conn('subject_classes')
    .select(COLUMNS)
    .join('campuses', 'campuses.id', 'subject_classes.campus_id')
    .join('users as teacher', 'teacher.id', 'subject_classes.teacher_id');
}

export function withEnrollmentCount(query, conn = db) {
  return query.select(
    conn('enrollments')
      .count('*')
      .whereRaw('enrollments.class_id = subject_classes.id')
      .andWhere('enrollments.status', 'active')
      .as('active_enrollments'),
  );
}

export function findById(id, conn = db) {
  return baseQuery(conn).where('subject_classes.id', id).first();
}

/** Bare row (no joins), optionally locked for the rest of a transaction. */
export function findRawById(id, conn = db, { forUpdate = false } = {}) {
  const query = conn('subject_classes').where({ id }).first();
  return forUpdate ? query.forUpdate() : query;
}

export async function insert(values, conn = db) {
  const [id] = await conn('subject_classes').insert(values);
  return id;
}

export function update(id, values, conn = db) {
  return conn('subject_classes')
    .where({ id })
    .update({ ...values, updated_at: conn.fn.now(3) });
}

export async function codeTaken({ code, academicPeriod, excludeId }, conn = db) {
  const query = conn('subject_classes').where({ code, academic_period: academicPeriod }).first('id');
  if (excludeId) query.whereNot('id', excludeId);
  return Boolean(await query);
}
