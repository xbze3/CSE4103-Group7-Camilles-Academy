import { db } from '../../db/knex.js';

export function toCampusAccess(row) {
  return {
    id: row.id,
    userId: row.user_id,
    campusId: row.campus_id,
    accessRole: row.access_role,
    status: row.status,
    grantedBy: row.granted_by,
    createdAt: row.created_at,
    revokedBy: row.revoked_by ?? null,
    revokedAt: row.revoked_at ?? null,
  };
}

/** Active cross-campus grants for one user, loaded on every authenticated request. */
export function activeGrantsForUser(userId, conn = db) {
  return conn('campus_access')
    .select('campus_id', 'access_role')
    .where({ user_id: userId, status: 'active' });
}

export function listForUser(userId, conn = db) {
  return conn('campus_access').where({ user_id: userId }).orderBy('id', 'desc');
}

export function findById(id, conn = db) {
  return conn('campus_access').where({ id }).first();
}

export async function insert(values, conn = db) {
  const [id] = await conn('campus_access').insert(values);
  return id;
}

export function revoke(id, revokedBy, conn = db) {
  return conn('campus_access')
    .where({ id, status: 'active' })
    .update({ status: 'revoked', revoked_by: revokedBy, revoked_at: conn.fn.now(3) });
}

export function hasActiveGrant({ userId, campusId, accessRole }, conn = db) {
  return conn('campus_access')
    .where({ user_id: userId, campus_id: campusId, access_role: accessRole, status: 'active' })
    .first('id')
    .then(Boolean);
}
