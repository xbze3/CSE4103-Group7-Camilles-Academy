/**
 * Integration tests run against a real MySQL database (TEST_DB_NAME, default "<DB_NAME>_test").
 * The database is created and migrated on first use and emptied before each test.
 */
import knex from 'knex';
import { config } from '../../src/config/env.js';
import { db } from '../../src/db/knex.js';
import { knexConfig } from '../../src/db/knexConfig.js';
import { clearSettingsCache } from '../../src/modules/admin/settings.service.js';

if (!config.isTest) {
  throw new Error('Integration tests must run with NODE_ENV=test (use npm test).');
}

let prepared = false;

export async function prepareDatabase() {
  if (prepared) return;
  const server = knex({ ...knexConfig, connection: { ...knexConfig.connection, database: undefined } });
  try {
    await server.raw('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci', [
      config.db.database,
    ]);
  } finally {
    await server.destroy();
  }
  await db.migrate.latest(knexConfig.migrations);
  prepared = true;
}

/** Mock-data tables, children first. Campuses are reference data and are kept. */
const TABLES = [
  'sessions',
  'settings',
  'activity_events',
  'resources',
  'resource_categories',
  'notifications',
  'announcement_reads',
  'announcements',
  'grade_history',
  'grades',
  'assignment_submissions',
  'assignments',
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
 * Empties all mock data before a test. DELETE is used because TRUNCATE is a slow DDL
 * statement; the append-only audit log rejects DELETE, so it alone is truncated.
 */
export async function resetDatabase() {
  await prepareDatabase();
  await db.raw('TRUNCATE TABLE audit_logs');
  // users.created_by references users, so break those links before deleting rows.
  await db('users').whereNotNull('created_by').update({ created_by: null });
  for (const table of TABLES) {
    await db(table).del();
  }
  clearSettingsCache();
}

export { db };
