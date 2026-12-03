/**
 * Announcements and in-platform notifications (SRS F17, REQ-115 to REQ-122).
 *
 * An announcement goes to one class (teachers and administrators), one campus, or the whole
 * academy (administrators), and for campus and academy announcements to chosen roles.
 * Removing an announcement only hides it. announcement_reads records who has read what (REQ-122).
 *
 * Notifications are written when something happens to a user (a resource published in their
 * class, results released). Upcoming deadlines are worked out when the list is read, so they
 * never go stale.
 */

export async function up(knex) {
  await knex.schema.createTable('announcements', (table) => {
    table.increments('id').primary();
    table.integer('author_id').unsigned().notNullable().references('id').inTable('users');
    table.string('title', 200).notNullable();
    table.text('body').notNullable();
    table.enu('audience', ['class', 'campus', 'academy']).notNullable();
    table.integer('class_id').unsigned().nullable().references('id').inTable('subject_classes');
    table.integer('campus_id').unsigned().nullable().references('id').inTable('campuses');
    // Campus and academy announcements: which roles see it, as a JSON list. NULL for class ones.
    table.json('roles').nullable();
    table.enu('status', ['published', 'archived', 'removed']).notNullable().defaultTo('published');
    table.datetime('published_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['audience', 'status', 'published_at'], 'announcements_audience_idx');
    table.index(['class_id', 'status'], 'announcements_class_idx');
  });

  await knex.schema.createTable('announcement_reads', (table) => {
    table.integer('announcement_id').unsigned().notNullable().references('id').inTable('announcements');
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users');
    table.datetime('read_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.primary(['announcement_id', 'user_id']);
  });

  await knex.schema.createTable('notifications', (table) => {
    table.bigIncrements('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users');
    table.enu('kind', ['resource_published', 'results_released']).notNullable();
    table.string('title', 300).notNullable();
    // Where the notification leads in the frontend, for example /classes/3?tab=resources.
    table.string('link', 300).notNullable();
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('read_at', { precision: 3 }).nullable();
    table.index(['user_id', 'read_at', 'created_at'], 'notifications_user_idx');
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('notifications');
  await knex.schema.dropTableIfExists('announcement_reads');
  await knex.schema.dropTableIfExists('announcements');
}
