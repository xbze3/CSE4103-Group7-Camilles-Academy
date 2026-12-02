/**
 * Student attempts at online tests (Design Spec 2.4 Attempt and Response, 3.2.5), individual
 * exceptions to a test's window and attempt limit, and the activity record (SRS F18).
 *
 * Questions cannot change once a test opens (assessment.rules.js), so attempts and responses
 * can reference question ids directly and still show exactly what the student answered (REQ-57).
 */

export async function up(knex) {
  await knex.schema.alterTable('tests', (table) => {
    // Integrity control: each attempt gets its own question order and option order.
    table.boolean('shuffle_questions').notNullable().defaultTo(false).after('attempt_limit');
  });

  await knex.schema.createTable('attempts', (table) => {
    table.increments('id').primary();
    table.integer('test_id').unsigned().notNullable().references('id').inTable('tests');
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    table.tinyint('attempt_number').unsigned().notNullable();
    table.enu('status', ['in_progress', 'submitted']).notNullable().defaultTo('in_progress');
    table.datetime('started_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    // The earlier of "start + time limit" and the closing date. Answers are refused after it.
    table.datetime('deadline_at', { precision: 3 }).notNullable();
    table.datetime('submitted_at', { precision: 3 }).nullable();
    // student: confirmed by the student; time_expired: the deadline passed; test_closed: the teacher closed the test.
    table.enu('submit_reason', ['student', 'time_expired', 'test_closed']).nullable();
    // [{ questionId, optionIds? }] in the order this student sees them.
    table.json('question_order').notNullable();
    table.unique(['test_id', 'student_id', 'attempt_number'], { indexName: 'attempts_test_student_number_unique' });
    table.index(['student_id', 'status'], 'attempts_student_status_idx');
  });
  // Database rule: a student has at most one attempt in progress per test.
  await knex.raw("ALTER TABLE attempts ADD COLUMN open_key TINYINT AS (IF(status = 'in_progress', 1, NULL)) STORED");
  await knex.raw('ALTER TABLE attempts ADD UNIQUE INDEX attempts_one_open (test_id, student_id, open_key)');

  await knex.schema.createTable('responses', (table) => {
    table.increments('id').primary();
    table.integer('attempt_id').unsigned().notNullable().references('id').inTable('attempts');
    table.integer('question_id').unsigned().notNullable().references('id').inTable('questions');
    // Multiple choice: { optionId }; true/false: { value }; short answer: { text }.
    table.json('answer').nullable();
    table.datetime('saved_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.unique(['attempt_id', 'question_id'], { indexName: 'responses_attempt_question_unique' });
  });

  await knex.schema.createTable('assessment_exceptions', (table) => {
    table.increments('id').primary();
    table.integer('test_id').unsigned().notNullable().references('id').inTable('tests');
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    // NULL keeps the test's own date.
    table.datetime('opens_at', { precision: 3 }).nullable();
    table.datetime('closes_at', { precision: 3 }).nullable();
    table.tinyint('extra_attempts').unsigned().notNullable().defaultTo(0);
    table.string('reason', 500).notNullable();
    table.integer('granted_by').unsigned().notNullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.unique(['test_id', 'student_id'], { indexName: 'assessment_exceptions_test_student_unique' });
  });

  // Platform usage and assessment participation (REQ-123, 124, 130). Append-only.
  await knex.schema.createTable('activity_events', (table) => {
    table.bigIncrements('id').primary();
    table.integer('student_id').unsigned().notNullable().references('id').inTable('users');
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    // REQ-130: platform usage is kept apart from assessment participation.
    table.enu('category', ['platform_usage', 'assessment_participation']).notNullable();
    table.string('event_type', 50).notNullable();
    table.string('record_type', 50).notNullable();
    table.integer('record_id').unsigned().notNullable();
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['class_id', 'created_at'], 'activity_events_class_time_idx');
    table.index(['student_id', 'created_at'], 'activity_events_student_time_idx');
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('activity_events');
  await knex.schema.dropTableIfExists('assessment_exceptions');
  await knex.schema.dropTableIfExists('responses');
  await knex.schema.dropTableIfExists('attempts');
  await knex.schema.alterTable('tests', (table) => {
    table.dropColumn('shuffle_questions');
  });
}
