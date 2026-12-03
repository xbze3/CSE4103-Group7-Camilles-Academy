/**
 * Helpers for loading mock data, shared by the development seed and the test suite.
 * Never used by the running API.
 */
import { formatUserCode } from '../modules/users/userCode.js';
import { nextUserSequence } from '../modules/users/user.model.js';

/** Tables holding mock data, children first. Campuses are reference data and are kept. */
const DATA_TABLES = [
  'audit_logs',
  'settings',
  'sessions',
  'resources',
  'resource_categories',
  'notifications',
  'announcement_reads',
  'announcements',
  'grade_history',
  'grades',
  'assignment_submissions',
  'assignments',
  'activity_events',
  'responses',
  'attempts',
  'assessment_exceptions',
  'questions',
  'tests',
  'enrollments',
  'subject_classes',
  'guardian_links',
  'campus_access',
  'id_counters',
  'users',
];

/**
 * Empties every mock-data table. TRUNCATE bypasses the audit log's append-only triggers,
 * which is intended: this only ever runs against development and test databases.
 */
export async function truncateAll(knex) {
  await knex.transaction(async (trx) => {
    await trx.raw('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of DATA_TABLES) {
      await trx.raw('TRUNCATE TABLE ??', [table]);
    }
    await trx.raw('SET FOREIGN_KEY_CHECKS = 1');
  });
}

export async function campusIdsByCode(knex) {
  const rows = await knex('campuses').select('id', 'code');
  return Object.fromEntries(rows.map((row) => [row.code, row.id]));
}

/** Inserts a user with a properly issued user code. Returns `{ id, userCode }`. */
export async function insertUser(
  knex,
  { campusId, campusCode, role, name, email, passwordHash, academyWide = false, status = 'active', mustChangePassword = false },
) {
  return knex.transaction(async (trx) => {
    const year = new Date().getUTCFullYear();
    const sequence = await nextUserSequence({ campusId, role, year }, trx);
    const userCode = formatUserCode({ campusCode, role, year, sequence });
    const [id] = await trx('users').insert({
      user_code: userCode,
      campus_id: campusId,
      name,
      email: email.toLowerCase(),
      password_hash: passwordHash,
      role,
      academy_wide: academyWide,
      status,
      must_change_password: mustChangePassword,
    });
    return { id, userCode };
  });
}
