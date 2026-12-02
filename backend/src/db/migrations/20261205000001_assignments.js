/**
 * Assignments and submissions (Design Spec 2.4 Assignment, Submission, 3.2.6; SRS F11).
 *
 * Every upload is kept: a resubmission adds a new version instead of replacing the old one.
 * Statuses (submitted, late, missing) are worked out from the dates when shown, not stored.
 * Marks live in `grades` with kind "assignment", one row per student and assignment, so the
 * gradebook, released results and the grade history treat them like test marks.
 */

export async function up(knex) {
  await knex.schema.createTable('assignments', (table) => {
    table.increments('id').primary();
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    table.string('title', 200).notNullable();
    table.text('instructions').notNullable();
    table.datetime('due_at', { precision: 3 }).notNullable();
    table.decimal('max_marks', 6, 1).notNullable();
    table.boolean('allow_late').notNullable().defaultTo(false);
    table.boolean('allow_resubmission').notNullable().defaultTo(false);
    table.enu('status', ['draft', 'published']).notNullable().defaultTo('draft');
    table.integer('created_by').unsigned().notNullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['class_id', 'status'], 'assignments_class_status_idx');
  });

  await knex.schema.createTable('assignment_submissions', (table) => {
    table.increments('id').primary();
    table.integer('assignment_id').unsigned().notNullable().references('id').inTable('assignments');
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    table.smallint('version').unsigned().notNullable();
    table.string('stored_path', 300).notNullable();
    table.string('file_name', 255).notNullable();
    table.integer('file_size').unsigned().notNullable();
    table.string('mime_type', 120).notNullable();
    table.datetime('submitted_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.boolean('late').notNullable();
    table.unique(['assignment_id', 'student_id', 'version'], { indexName: 'assignment_submissions_version_unique' });
  });

  await knex.raw("ALTER TABLE grades MODIFY kind ENUM('test', 'manual', 'assignment') NOT NULL");
  await knex.schema.alterTable('grades', (table) => {
    table.integer('assignment_id').unsigned().nullable().references('id').inTable('assignments').after('attempt_id');
    // One assignment grade per student; NULLs (tests and manual grades) do not collide.
    table.unique(['assignment_id', 'student_id'], { indexName: 'grades_assignment_student_unique' });
  });
}

export async function down(knex) {
  await knex('grades').where({ kind: 'assignment' }).del();
  await knex.schema.alterTable('grades', (table) => {
    table.dropUnique(['assignment_id', 'student_id'], 'grades_assignment_student_unique');
    table.dropForeign(['assignment_id']);
    table.dropColumn('assignment_id');
  });
  await knex.raw("ALTER TABLE grades MODIFY kind ENUM('test', 'manual') NOT NULL");
  await knex.schema.dropTableIfExists('assignment_submissions');
  await knex.schema.dropTableIfExists('assignments');
}
