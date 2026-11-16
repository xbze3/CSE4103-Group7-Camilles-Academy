/**
 * Cross-campus authorisation, verified guardian links and login sessions.
 *
 * MySQL has no partial unique indexes, so "only one active row" rules use a stored
 * generated column that is 1 for the active state and NULL otherwise. NULLs never
 * collide in a unique index, so historical (revoked/removed) rows are kept freely.
 */

export async function up(knex) {
  await knex.schema.createTable('campus_access', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users');
    table.integer('campus_id').unsigned().notNullable().references('id').inTable('campuses');
    table.enu('access_role', ['admin', 'teacher', 'student']).notNullable();
    table.enu('status', ['active', 'revoked']).notNullable().defaultTo('active');
    table.integer('granted_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.integer('revoked_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('revoked_at', { precision: 3 }).nullable();
    table.index(['campus_id', 'status'], 'campus_access_campus_status_idx');
  });
  await knex.raw(
    "ALTER TABLE campus_access ADD COLUMN active_key TINYINT AS (IF(status = 'active', 1, NULL)) STORED",
  );
  await knex.raw(
    'ALTER TABLE campus_access ADD UNIQUE INDEX campus_access_one_active (user_id, campus_id, access_role, active_key)',
  );

  await knex.schema.createTable('guardian_links', (table) => {
    table.increments('id').primary();
    table.integer('guardian_id').unsigned().notNullable().references('id').inTable('users');
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    table.enu('status', ['verified', 'removed']).notNullable().defaultTo('verified');
    table.integer('verified_by').unsigned().notNullable().references('id').inTable('users');
    table.datetime('verified_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.integer('removed_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('removed_at', { precision: 3 }).nullable();
    table.index(['student_id', 'status'], 'guardian_links_student_status_idx');
  });
  await knex.raw(
    "ALTER TABLE guardian_links ADD COLUMN active_key TINYINT AS (IF(status = 'verified', 1, NULL)) STORED",
  );
  await knex.raw(
    'ALTER TABLE guardian_links ADD UNIQUE INDEX guardian_links_one_active (guardian_id, student_id, active_key)',
  );

  await knex.schema.createTable('sessions', (table) => {
    table.string('id', 36).primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('last_seen_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('expires_at', { precision: 3 }).notNullable();
    table.datetime('revoked_at', { precision: 3 }).nullable();
    table.string('revoked_reason', 40).nullable();
    table.string('ip', 45).nullable();
    table.string('user_agent', 255).nullable();
    table.index(['user_id', 'revoked_at'], 'sessions_user_revoked_idx');
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('sessions');
  await knex.schema.dropTableIfExists('guardian_links');
  await knex.schema.dropTableIfExists('campus_access');
}
