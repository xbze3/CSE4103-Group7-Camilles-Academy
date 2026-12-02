/**
 * Marking and the gradebook (Design Spec 2.4 Grade, 3.2.7; SRS F12 to F14).
 *
 * Each answer carries its own marks, so a teacher can see and correct how a total was reached.
 * Each submitted attempt gets one grade row; manual grades (work done outside the platform)
 * use the same table with kind "manual". Assignment grades join in their own migration.
 *
 * grade_history keeps every change to a grade's marks or feedback (REQ-97), next to the
 * audit log entry the service writes in the same transaction (REQ-141).
 */

export async function up(knex) {
  await knex.schema.alterTable('responses', (table) => {
    // NULL until marked. Multiple choice and true/false are marked on submission.
    table.decimal('marks_awarded', 6, 1).nullable();
    table.boolean('auto_marked').notNullable().defaultTo(false);
    table.text('feedback').nullable();
    table.integer('marked_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('marked_at', { precision: 3 }).nullable();
  });

  await knex.schema.createTable('grades', (table) => {
    table.increments('id').primary();
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    table.enu('kind', ['test', 'manual']).notNullable();
    table.integer('test_id').unsigned().nullable().references('id').inTable('tests');
    table.integer('attempt_id').unsigned().nullable().unique().references('id').inTable('attempts');
    // Manual grades only: what the mark is for, e.g. "Oral presentation".
    table.string('title', 200).nullable();
    // NULL while answers still need marking.
    table.decimal('marks', 6, 1).nullable();
    table.decimal('max_marks', 6, 1).notNullable();
    table.text('feedback').nullable();
    // needs_marking -> marked -> published. Students and parents see published grades only (REQ-90).
    table.enu('status', ['needs_marking', 'marked', 'published']).notNullable();
    table.integer('graded_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('graded_at', { precision: 3 }).nullable();
    table.integer('published_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('published_at', { precision: 3 }).nullable();
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['class_id', 'kind'], 'grades_class_kind_idx');
    table.index(['student_id', 'status'], 'grades_student_status_idx');
    table.index(['test_id', 'status'], 'grades_test_status_idx');
  });

  await knex.schema.createTable('grade_history', (table) => {
    table.bigIncrements('id').primary();
    table.integer('grade_id').unsigned().notNullable().references('id').inTable('grades');
    // The question changed, for marks on a single answer; NULL for the grade as a whole.
    table.integer('question_id').unsigned().nullable().references('id').inTable('questions');
    table.decimal('old_marks', 6, 1).nullable();
    table.decimal('new_marks', 6, 1).nullable();
    table.text('old_feedback').nullable();
    table.text('new_feedback').nullable();
    table.integer('changed_by').unsigned().notNullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['grade_id', 'created_at'], 'grade_history_grade_time_idx');
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('grade_history');
  await knex.schema.dropTableIfExists('grades');
  await knex.schema.alterTable('responses', (table) => {
    table.dropForeign(['marked_by']);
    table.dropColumn('marked_at');
    table.dropColumn('marked_by');
    table.dropColumn('feedback');
    table.dropColumn('auto_marked');
    table.dropColumn('marks_awarded');
  });
}
