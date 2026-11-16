/**
 * System settings and the append-only audit log.
 */

export async function up(knex) {
  // Only overrides are stored; defaults and allowed ranges live in settings.definitions.js.
  await knex.schema.createTable('settings', (table) => {
    table.string('setting_key', 64).primary();
    table.string('value', 255).notNullable();
    table.integer('updated_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
  });

  await knex.schema.createTable('audit_logs', (table) => {
    table.bigIncrements('id').primary();
    table.integer('actor_id').unsigned().nullable().references('id').inTable('users');
    table.string('event_type', 64).notNullable();
    table.string('record_type', 40).nullable();
    table.string('record_id', 64).nullable();
    table.integer('campus_id').unsigned().nullable().references('id').inTable('campuses');
    table.json('old_value').nullable();
    table.json('new_value').nullable();
    table.string('ip', 45).nullable();
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['created_at'], 'audit_logs_created_idx');
    table.index(['actor_id', 'created_at'], 'audit_logs_actor_created_idx');
    table.index(['event_type', 'created_at'], 'audit_logs_event_created_idx');
    table.index(['campus_id', 'created_at'], 'audit_logs_campus_created_idx');
    table.index(['record_type', 'record_id'], 'audit_logs_record_idx');
  });

  // Audit entries can never be edited or deleted, even by code that bypasses the API.
  await createAppendOnlyTriggers(knex);
}

// MySQL error numbers raised when the connecting user may not create triggers while binary
// logging is on (common on hosted MySQL and on fresh local installs with a non-root user).
const TRIGGER_PRIVILEGE_ERRORS = new Set([1419, 1227, 1142]);

async function createAppendOnlyTriggers(knex) {
  const statements = [
    `CREATE TRIGGER audit_logs_no_update BEFORE UPDATE ON audit_logs
     FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only'`,
    `CREATE TRIGGER audit_logs_no_delete BEFORE DELETE ON audit_logs
     FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only'`,
  ];
  try {
    for (const statement of statements) {
      await knex.raw(statement);
    }
  } catch (error) {
    if (!TRIGGER_PRIVILEGE_ERRORS.has(error.errno)) throw error;
    console.warn(
      '[migrate] WARNING: could not create the audit_logs append-only triggers ' +
        `(${error.code}). The API never edits or deletes audit entries, but the database ` +
        'guard is missing. Run the migration as a user with the TRIGGER privilege after ' +
        '`SET GLOBAL log_bin_trust_function_creators = 1;`, then ' +
        '`npm run migrate:rollback && npm run migrate` (see docs/database.md).',
    );
  }
}

export async function down(knex) {
  await knex.raw('DROP TRIGGER IF EXISTS audit_logs_no_delete');
  await knex.raw('DROP TRIGGER IF EXISTS audit_logs_no_update');
  await knex.schema.dropTableIfExists('audit_logs');
  await knex.schema.dropTableIfExists('settings');
}
