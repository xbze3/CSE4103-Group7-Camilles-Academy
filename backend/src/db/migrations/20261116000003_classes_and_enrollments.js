/**
 * Subject classes (each on exactly one campus) and student enrolments.
 */

export async function up(knex) {
  await knex.schema.createTable('subject_classes', (table) => {
    table.increments('id').primary();
    table.integer('campus_id').unsigned().notNullable().references('id').inTable('campuses');
    table.integer('teacher_id').unsigned().notNullable().references('id').inTable('users');
    table.string('code', 30).notNullable();
    table.string('name', 150).notNullable();
    table.string('subject', 100).notNullable();
    table.string('academic_period', 30).notNullable();
    table.enu('status', ['active', 'archived']).notNullable().defaultTo('active');
    table.datetime('archived_at', { precision: 3 }).nullable();
    table.integer('created_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    // A class code may only be used once per academic period (Design Spec 3.2.3.3).
    table.unique(['code', 'academic_period'], { indexName: 'subject_classes_code_period_unique' });
    table.index(['campus_id', 'status'], 'subject_classes_campus_status_idx');
    table.index(['teacher_id', 'status'], 'subject_classes_teacher_status_idx');
  });

  await knex.schema.createTable('enrollments', (table) => {
    table.increments('id').primary();
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    table.enu('status', ['active', 'withdrawn']).notNullable().defaultTo('active');
    table.integer('enrolled_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('enrolled_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.integer('withdrawn_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('withdrawn_at', { precision: 3 }).nullable();
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['class_id', 'status'], 'enrollments_class_status_idx');
    table.index(['student_id', 'status'], 'enrollments_student_status_idx');
  });
  // Database rule: a student can hold at most one *active* enrolment per class.
  await knex.raw(
    "ALTER TABLE enrollments ADD COLUMN active_key TINYINT AS (IF(status = 'active', 1, NULL)) STORED",
  );
  await knex.raw(
    'ALTER TABLE enrollments ADD UNIQUE INDEX enrollments_one_active (student_id, class_id, active_key)',
  );
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('enrollments');
  await knex.schema.dropTableIfExists('subject_classes');
}
