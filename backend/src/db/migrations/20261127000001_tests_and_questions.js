/**
 * Online tests and their questions (Design Spec 2.4 Test and Question, 3.2.5).
 *
 * Questions are replaced as a whole while a test is edited, and only until it opens
 * (see assessments/assessment.rules.js). After that no student attempt can ever point at
 * a removed question, so questions need no status column.
 */

export async function up(knex) {
  await knex.schema.createTable('tests', (table) => {
    table.increments('id').primary();
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    table.string('title', 200).notNullable();
    table.text('instructions').nullable();
    // NULL means untimed.
    table.smallint('time_limit_minutes').unsigned().nullable();
    table.tinyint('attempt_limit').unsigned().notNullable();
    // Both dates may be empty in a draft; publishing requires them.
    table.datetime('opens_at', { precision: 3 }).nullable();
    table.datetime('closes_at', { precision: 3 }).nullable();
    table.enu('status', ['draft', 'published', 'closed']).notNullable().defaultTo('draft');
    table.integer('published_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('published_at', { precision: 3 }).nullable();
    table.integer('closed_by').unsigned().nullable().references('id').inTable('users');
    table.datetime('closed_at', { precision: 3 }).nullable();
    table.integer('created_by').unsigned().notNullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['class_id', 'status'], 'tests_class_status_idx');
  });

  await knex.schema.createTable('questions', (table) => {
    table.increments('id').primary();
    table.integer('test_id').unsigned().notNullable().references('id').inTable('tests');
    table.smallint('position').unsigned().notNullable();
    table.enu('question_type', ['multiple_choice', 'true_false', 'short_answer']).notNullable();
    table.text('prompt').notNullable();
    // NULL until the teacher sets it; publishing requires it. Marks go in steps of 0.5.
    table.decimal('max_marks', 6, 1).nullable();
    // Multiple choice: [{ id, text }]. Option ids are positions, so they stay fixed per version.
    table.json('options').nullable();
    // Multiple choice: { optionIds: [...] }; true/false: { value: true|false }. Never sent to students.
    table.json('answer_key').nullable();
    table.unique(['test_id', 'position'], { indexName: 'questions_test_position_unique' });
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('questions');
  await knex.schema.dropTableIfExists('tests');
}
