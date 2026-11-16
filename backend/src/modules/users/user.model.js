import { db } from '../../db/knex.js';

const PUBLIC_COLUMNS = [
  'users.id',
  'users.user_code',
  'users.campus_id',
  'users.name',
  'users.email',
  'users.role',
  'users.academy_wide',
  'users.status',
  'users.must_change_password',
  'users.last_login_at',
  'users.created_at',
  'users.updated_at',
];

/** Maps a users row to the API shape. The password hash is never part of it. */
export function toUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    userCode: row.user_code,
    name: row.name,
    email: row.email,
    role: row.role,
    campusId: row.campus_id,
    academyWide: Boolean(row.academy_wide),
    status: row.status,
    mustChangePassword: Boolean(row.must_change_password),
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Compact reference used when a user appears inside another record. */
export function toUserSummary(row, prefix = '') {
  if (!row || row[`${prefix}id`] == null) return null;
  return {
    id: row[`${prefix}id`],
    userCode: row[`${prefix}user_code`],
    name: row[`${prefix}name`],
  };
}

export function findById(id, conn = db) {
  return conn('users').select(PUBLIC_COLUMNS).where('users.id', id).first();
}

export function findByIdForUpdate(id, conn) {
  return conn('users').select(PUBLIC_COLUMNS).where('users.id', id).forUpdate().first();
}

export function findManyByIds(ids, conn = db) {
  if (ids.length === 0) return Promise.resolve([]);
  return conn('users').select(PUBLIC_COLUMNS).whereIn('users.id', ids);
}

/** Login lookup by email (case-insensitive) or user code. Includes the password hash. */
export function findCredentialsByIdentifier(identifier, conn = db) {
  const value = identifier.trim();
  return conn('users')
    .select([...PUBLIC_COLUMNS, 'users.password_hash'])
    .where((qb) => qb.where('users.email', value.toLowerCase()).orWhere('users.user_code', value.toUpperCase()))
    .first();
}

export function findPasswordHash(id, conn = db) {
  return conn('users').select('password_hash').where({ id }).first();
}

export async function insert(values, conn = db) {
  const [id] = await conn('users').insert(values);
  return id;
}

export function update(id, values, conn = db) {
  return conn('users')
    .where({ id })
    .update({ ...values, updated_at: conn.fn.now(3) });
}

export async function emailTaken(email, { excludeId, conn = db } = {}) {
  const query = conn('users').where('email', email.toLowerCase()).first('id');
  if (excludeId) query.whereNot('id', excludeId);
  return Boolean(await query);
}

/** Base query for user listings; callers add scope, filters and pagination. */
export function listQuery(conn = db) {
  return conn('users').select(PUBLIC_COLUMNS);
}

/**
 * Atomically reserves the next sequence number for a campus/role/year. Uses MySQL's
 * LAST_INSERT_ID(expr) idiom, so concurrent transactions serialise on the counter row.
 */
export async function nextUserSequence({ campusId, role, year }, conn) {
  await conn.raw(
    `INSERT INTO id_counters (campus_id, role, year, last_sequence)
     VALUES (?, ?, ?, LAST_INSERT_ID(1))
     ON DUPLICATE KEY UPDATE last_sequence = LAST_INSERT_ID(last_sequence + 1)`,
    [campusId, role, year],
  );
  const [rows] = await conn.raw('SELECT LAST_INSERT_ID() AS value');
  return Number(rows[0].value);
}

/** What still depends on a user in their current role; used to block unsafe role changes. */
export async function activeDependencies(userId, conn = db) {
  const [enrollments, classes, childLinks, parentLinks] = await Promise.all([
    conn('enrollments').where({ student_id: userId, status: 'active' }).count({ total: '*' }).first(),
    conn('subject_classes').where({ teacher_id: userId, status: 'active' }).count({ total: '*' }).first(),
    conn('guardian_links').where({ guardian_id: userId, status: 'verified' }).count({ total: '*' }).first(),
    conn('guardian_links').where({ student_id: userId, status: 'verified' }).count({ total: '*' }).first(),
  ]);
  return {
    activeEnrollments: Number(enrollments.total),
    activeClassesTaught: Number(classes.total),
    linkedChildren: Number(childLinks.total),
    linkedGuardians: Number(parentLinks.total),
  };
}
