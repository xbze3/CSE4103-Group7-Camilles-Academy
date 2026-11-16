import { db } from '../../db/knex.js';

export function toGuardianLink(row) {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    guardian: { id: row.guardian_id, userCode: row.guardian_user_code, name: row.guardian_name },
    student: {
      id: row.student_id,
      userCode: row.student_user_code,
      name: row.student_name,
      campusId: row.student_campus_id,
    },
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    removedBy: row.removed_by ?? null,
    removedAt: row.removed_at ?? null,
  };
}

export function detailedQuery(conn = db) {
  return conn('guardian_links')
    .select(
      'guardian_links.*',
      'guardian.user_code as guardian_user_code',
      'guardian.name as guardian_name',
      'guardian.campus_id as guardian_campus_id',
      'student.user_code as student_user_code',
      'student.name as student_name',
      'student.campus_id as student_campus_id',
    )
    .join('users as guardian', 'guardian.id', 'guardian_links.guardian_id')
    .join('users as student', 'student.id', 'guardian_links.student_id');
}

export function findDetailedById(id, conn = db) {
  return detailedQuery(conn).where('guardian_links.id', id).first();
}

export async function insert(values, conn = db) {
  const [id] = await conn('guardian_links').insert(values);
  return id;
}

export function update(id, values, conn = db) {
  return conn('guardian_links').where({ id }).update(values);
}

export function hasVerifiedLink(guardianId, studentId, conn = db) {
  return conn('guardian_links')
    .where({ guardian_id: guardianId, student_id: studentId, status: 'verified' })
    .first('id')
    .then(Boolean);
}
