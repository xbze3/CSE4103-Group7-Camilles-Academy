/**
 * Educational resources and their categories (Design Spec 2.4 Resource, 3.2.4; SRS F7, F8).
 *
 * A resource is either an uploaded file or a link (for example a YouTube video, REQ-43).
 * Removing a resource only hides it (status "removed"), like every other record here.
 * Category names are unique per class; the case-insensitive collation makes "Week 1" and
 * "week 1" the same name.
 */

export async function up(knex) {
  await knex.schema.createTable('resource_categories', (table) => {
    table.increments('id').primary();
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    table.string('name', 100).notNullable();
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.unique(['class_id', 'name'], { indexName: 'resource_categories_class_name_unique' });
  });

  await knex.schema.createTable('resources', (table) => {
    table.increments('id').primary();
    table.integer('class_id').unsigned().notNullable().references('id').inTable('subject_classes');
    // Set to NULL when its category is deleted ("Uncategorised").
    table.integer('category_id').unsigned().nullable().references('id').inTable('resource_categories').onDelete('SET NULL');
    table.enu('kind', ['file', 'link']).notNullable();
    table.string('title', 200).notNullable();
    table.text('description').nullable();
    table.string('url', 2000).nullable();
    // Files only. stored_path is relative to the upload folder; file_name is the original name.
    table.string('stored_path', 300).nullable();
    table.string('file_name', 255).nullable();
    table.integer('file_size').unsigned().nullable();
    table.string('mime_type', 120).nullable();
    table.tinyint('week').unsigned().nullable();
    table.boolean('published').notNullable().defaultTo(false);
    table.smallint('version').unsigned().notNullable().defaultTo(1);
    table.enu('status', ['active', 'removed']).notNullable().defaultTo('active');
    table.integer('created_by').unsigned().notNullable().references('id').inTable('users');
    table.datetime('created_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.datetime('updated_at', { precision: 3 }).notNullable().defaultTo(knex.fn.now(3));
    table.index(['class_id', 'status', 'published'], 'resources_class_status_idx');
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('resources');
  await knex.schema.dropTableIfExists('resource_categories');
}
