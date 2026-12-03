/**
 * ResourceService (Design Spec 3.2.4; SRS F7, F8). Class teachers upload files and share
 * links, organise them into categories and weeks, and publish them; enrolled students see
 * and download published resources only.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { acceptFile, removeStored, sendStored } from '../../lib/uploads.js';
import { ROLES } from '../access/roles.js';
import { assertClassWritable, canAccessClass } from '../access/scope.service.js';
import { ACTIVITY, record as recordActivity } from '../activity/activity.service.js';
import * as classModel from '../classes/class.model.js';
import * as notifications from '../communication/notification.service.js';

export function toResource(row) {
  return {
    id: row.id,
    classId: row.class_id,
    title: row.title,
    description: row.description ?? null,
    kind: row.kind,
    url: row.kind === 'link' ? row.url : null,
    fileName: row.file_name ?? null,
    fileSize: row.file_size ?? null,
    categoryId: row.category_id ?? null,
    week: row.week ?? null,
    published: Boolean(row.published),
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const toCategory = (row) => ({ id: row.id, classId: row.class_id, name: row.name });

/**
 * Resources of a class, newest first (REQ-47, 48). Teachers and administrators see drafts too;
 * students only see published ones.
 */
export async function listResources(user, classId, { q, categoryId }) {
  const query = db('resources').where({ class_id: classId, status: 'active' });
  if (user.role === ROLES.STUDENT) query.where({ published: true });
  if (categoryId) query.where({ category_id: categoryId });
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
    // The column collation is case-insensitive, so a plain LIKE matches any case.
    query.where((where) => where.where('title', 'like', like).orWhere('description', 'like', like).orWhere('file_name', 'like', like));
  }
  const rows = await query.orderBy([
    { column: 'week', order: 'asc', nulls: 'last' },
    { column: 'created_at', order: 'desc' },
    { column: 'id', order: 'desc' },
  ]);
  return rows.map(toResource);
}

/** Uploads a file or shares a link (REQ-37 to 43). */
export async function createResource(actor, cls, input, file) {
  assertClassWritable(cls);
  await assertCategoryInClass(input.categoryId, cls.id);
  const values = {
    class_id: cls.id,
    category_id: input.categoryId ?? null,
    kind: input.kind,
    title: input.title,
    description: input.description ?? null,
    week: input.week ?? null,
    published: input.published,
    created_by: actor.id,
  };
  if (input.kind === 'link') {
    if (!input.url) throw fieldError('url', 'Enter a link that starts with http:// or https://.');
    values.url = input.url;
  } else {
    const stored = await acceptFile(file, `resources/${cls.id}`);
    Object.assign(values, {
      stored_path: stored.storedPath,
      file_name: stored.originalName,
      file_size: stored.size,
      mime_type: stored.mimeType,
    });
  }
  const [id] = await db('resources').insert(values);
  const created = await db('resources').where({ id }).first();
  if (created.published) await notifications.resourcePublished(db, created);
  return toResource(created);
}

/** Title, description, category, week, link and publishing (REQ-40, 46, 49). */
export async function updateResource(actor, resourceId, changes) {
  const { resource, cls } = await loadForTeacher(actor, resourceId);
  assertClassWritable(cls);
  if (changes.categoryId !== undefined) await assertCategoryInClass(changes.categoryId, cls.id);
  if (changes.url !== undefined && resource.kind !== 'link') throw fieldError('url', 'Only links have an address.');
  const columns = { updated_at: new Date() };
  for (const [field, column] of Object.entries({
    title: 'title',
    description: 'description',
    categoryId: 'category_id',
    week: 'week',
    published: 'published',
    url: 'url',
  })) {
    if (changes[field] !== undefined) columns[column] = changes[field];
  }
  await db('resources').where({ id: resource.id }).update(columns);
  const updated = await db('resources').where({ id: resource.id }).first();
  if (updated.published && !resource.published) await notifications.resourcePublished(db, updated);
  return toResource(updated);
}

/** Hides a resource from everyone (REQ-40). The record and file are kept. */
export async function removeResource(actor, resourceId) {
  const { resource, cls } = await loadForTeacher(actor, resourceId);
  assertClassWritable(cls);
  await db('resources').where({ id: resource.id }).update({ status: 'removed', updated_at: new Date() });
}

/** Replaces the file of a file resource; the version number goes up (REQ-40). */
export async function replaceFile(actor, resourceId, file) {
  const { resource, cls } = await loadForTeacher(actor, resourceId);
  assertClassWritable(cls);
  if (resource.kind !== 'file') throw fieldError('file', 'Only uploaded files can be replaced.');
  const stored = await acceptFile(file, `resources/${cls.id}`);
  await db('resources')
    .where({ id: resource.id })
    .update({
      stored_path: stored.storedPath,
      file_name: stored.originalName,
      file_size: stored.size,
      mime_type: stored.mimeType,
      version: resource.version + 1,
      updated_at: new Date(),
    });
  await removeStored(resource.stored_path);
  return toResource(await db('resources').where({ id: resource.id }).first());
}

/**
 * Downloads a file (REQ-41). Students must be enrolled and the resource published. A student's
 * download is recorded as platform usage, never as proof of learning (REQ-123, 130).
 */
export async function download(user, resourceId, res) {
  const resource = await db('resources').where({ id: resourceId, status: 'active' }).first();
  if (!resource || resource.kind !== 'file') throw new NotFoundError('Resource');
  if (!(await canAccessClass(user, resource.class_id, 'view'))) throw new ScopeDeniedError('Resource');
  if (user.role === ROLES.STUDENT) {
    if (!resource.published) throw new NotFoundError('Resource');
    await recordActivity(db, ACTIVITY.RESOURCE_OPENED, { studentId: user.id, classId: resource.class_id, recordId: resource.id });
  }
  await sendStored(res, { storedPath: resource.stored_path, originalName: resource.file_name, mimeType: resource.mime_type });
}

export async function listCategories(classId) {
  const rows = await db('resource_categories').where({ class_id: classId }).orderBy('name');
  return rows.map(toCategory);
}

export async function createCategory(cls, name) {
  assertClassWritable(cls);
  const [id] = await db('resource_categories').insert({ class_id: cls.id, name }).catch(duplicateName);
  return toCategory(await db('resource_categories').where({ id }).first());
}

export async function renameCategory(cls, categoryId, name) {
  assertClassWritable(cls);
  const category = await db('resource_categories').where({ id: categoryId, class_id: cls.id }).first();
  if (!category) throw new NotFoundError('Category');
  await db('resource_categories').where({ id: category.id }).update({ name }).catch(duplicateName);
  return toCategory({ ...category, name });
}

/** Deletes a category; its resources become uncategorised, nothing else changes. */
export async function deleteCategory(cls, categoryId) {
  assertClassWritable(cls);
  const removed = await db.transaction(async (trx) => {
    await trx('resources').where({ category_id: categoryId, class_id: cls.id }).update({ category_id: null });
    return trx('resource_categories').where({ id: categoryId, class_id: cls.id }).del();
  });
  if (!removed) throw new NotFoundError('Category');
}

/** A resource of a class the caller teaches (or administers). Others answer 404. */
async function loadForTeacher(actor, resourceId) {
  const resource = await db('resources').where({ id: resourceId, status: 'active' }).first();
  if (!resource) throw new NotFoundError('Resource');
  if (!(await canAccessClass(actor, resource.class_id, 'teach'))) throw new ScopeDeniedError('Resource');
  return { resource, cls: await classModel.findRawById(resource.class_id) };
}

async function assertCategoryInClass(categoryId, classId) {
  if (categoryId == null) return;
  const found = await db('resource_categories').where({ id: categoryId, class_id: classId }).first('id');
  if (!found) throw fieldError('categoryId', 'Choose one of this class’s categories.');
}

function duplicateName(error) {
  if (error?.code === 'ER_DUP_ENTRY') throw fieldError('name', 'A category with that name already exists.', 'DUPLICATE_CATEGORY');
  throw error;
}

function fieldError(path, message, code = 'INVALID_RESOURCE') {
  return new BadRequestError(code, message, [{ path, message }]);
}
