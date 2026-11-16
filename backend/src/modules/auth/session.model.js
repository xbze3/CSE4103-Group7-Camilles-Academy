import { db } from '../../db/knex.js';

export function insert(values, conn = db) {
  return conn('sessions').insert(values);
}

export function findById(id, conn = db) {
  return conn('sessions').where({ id }).first();
}

export function touch(id, conn = db) {
  return conn('sessions').where({ id }).update({ last_seen_at: conn.fn.now(3) });
}

export function revoke(id, reason, conn = db) {
  return conn('sessions')
    .where({ id })
    .whereNull('revoked_at')
    .update({ revoked_at: conn.fn.now(3), revoked_reason: reason });
}

/** Ends every open session of a user, optionally keeping one (the caller's own). */
export function revokeAllForUser(userId, reason, { exceptId, conn = db } = {}) {
  const query = conn('sessions')
    .where({ user_id: userId })
    .whereNull('revoked_at')
    .update({ revoked_at: conn.fn.now(3), revoked_reason: reason });
  if (exceptId) query.whereNot('id', exceptId);
  return query;
}
