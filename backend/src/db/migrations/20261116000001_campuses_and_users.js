/**
 * Campuses, user accounts and the counter that issues unique user codes.
 *
 * The four campuses are reference data installed with the system (Design Spec 3.2.2.3),
 * so they are inserted here rather than through the API or the dev seed.
 */

const CAMPUSES = [
  { code: 'SOE', name: 'Soesdyke' },
  { code: 'DIA', name: 'Diamond' },
  { code: 'CRA', name: 'Crane' },
  { code: 'LUS', name: 'Lusignan' },
];

export async function up(knex) {
  await knex.schema.createTable('campuses', (table) => {
    table.increments('id').primary();
    table.string('code', 3).notNullable().unique();
    table.string('name', 100).notNullable().unique();
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
  });

  await knex('campuses').insert(CAMPUSES);

  await knex.schema.createTable('users', (table) => {
    table.increments('id').primary();
    table.string('user_code', 20).notNullable().unique();
    table.integer('campus_id').unsigned().notNullable().references('id').inTable('campuses');
    table.string('name', 150).notNullable();
    table.string('email', 254).notNullable().unique();
    table.string('password_hash', 255).notNullable();
    table.enu('role', ['admin', 'teacher', 'student', 'parent']).notNullable();
    table.boolean('academy_wide').notNullable().defaultTo(false);
    table.enu('status', ['active', 'inactive']).notNullable().defaultTo('active');
    table.boolean('must_change_password').notNullable().defaultTo(true);
    table.datetime('last_login_at', { precision: 3 }).nullable();
    table.integer('created_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['campus_id', 'role', 'status'], 'users_campus_role_status_idx');
    table.index(['role', 'status'], 'users_role_status_idx');
  });

  // Academy-wide (four-campus) access is only meaningful for administrators.
  await knex.raw(
    "ALTER TABLE users ADD CONSTRAINT users_academy_wide_admin_only CHECK (academy_wide = 0 OR role = 'admin')",
  );

  // One row per campus/role/year. Incremented atomically with LAST_INSERT_ID() so two
  // concurrent account creations can never receive the same user code.
  await knex.schema.createTable('id_counters', (table) => {
    table.integer('campus_id').unsigned().notNullable().references('id').inTable('campuses');
    table.enu('role', ['admin', 'teacher', 'student', 'parent']).notNullable();
    table.smallint('year').unsigned().notNullable();
    table.integer('last_sequence').unsigned().notNullable();
    table.primary(['campus_id', 'role', 'year']);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('id_counters');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('campuses');
}
