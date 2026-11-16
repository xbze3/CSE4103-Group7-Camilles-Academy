import { db } from '../../db/knex.js';

export function toCampus(row) {
  return { id: row.id, code: row.code, name: row.name };
}

export function findById(id, conn = db) {
  return conn('campuses').where({ id }).first();
}

export function listAll(conn = db) {
  return conn('campuses').orderBy('id');
}

/**
 * Head counts per campus, in one grouped query per table. Pass `campusIds = null` for all.
 * Returns a Map of campusId -> counts.
 */
export async function countsByCampus(campusIds, conn = db) {
  const users = conn('users')
    .select('campus_id', 'role')
    .count({ total: '*' })
    .where('status', 'active')
    .groupBy('campus_id', 'role');
  const classes = conn('subject_classes')
    .select('campus_id', 'status')
    .count({ total: '*' })
    .groupBy('campus_id', 'status');
  const enrollments = conn('enrollments')
    .join('subject_classes', 'subject_classes.id', 'enrollments.class_id')
    .select('subject_classes.campus_id')
    .count({ total: '*' })
    .where('enrollments.status', 'active')
    .groupBy('subject_classes.campus_id');
  if (campusIds) {
    users.whereIn('campus_id', campusIds);
    classes.whereIn('campus_id', campusIds);
    enrollments.whereIn('subject_classes.campus_id', campusIds);
  }
  const [userRows, classRows, enrollmentRows] = await Promise.all([users, classes, enrollments]);

  const counts = new Map();
  const entry = (campusId) => {
    if (!counts.has(campusId)) {
      counts.set(campusId, {
        students: 0,
        teachers: 0,
        parents: 0,
        admins: 0,
        activeClasses: 0,
        archivedClasses: 0,
        activeEnrollments: 0,
      });
    }
    return counts.get(campusId);
  };
  const roleKey = { student: 'students', teacher: 'teachers', parent: 'parents', admin: 'admins' };
  for (const row of userRows) entry(row.campus_id)[roleKey[row.role]] = Number(row.total);
  for (const row of classRows) {
    entry(row.campus_id)[row.status === 'active' ? 'activeClasses' : 'archivedClasses'] = Number(row.total);
  }
  for (const row of enrollmentRows) entry(row.campus_id).activeEnrollments = Number(row.total);
  return counts;
}
