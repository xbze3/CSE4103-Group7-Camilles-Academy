/**
 * AnnouncementService (SRS F17, REQ-115 to REQ-120, REQ-122).
 *
 * Audiences:
 *   class   - students actively enrolled in the class, and its teacher (teachers and administrators post)
 *   campus  - the chosen roles on one campus (administrators of that campus post)
 *   academy - the chosen roles on every campus (academy-wide administrators post)
 * Parents belong to their own campus and to the campuses of their verified children.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ForbiddenError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { ROLES } from '../access/roles.js';
import { assertCanAdministerCampus, canAccessClass, canAdministerCampus, isAcademyAdmin } from '../access/scope.service.js';

const parseRoles = (value) => (value == null ? null : typeof value === 'string' ? JSON.parse(value) : value);

function toAnnouncement(row, { read } = {}) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    audience: row.audience,
    class: row.class_id ? { id: row.class_id, name: row.class_name, code: row.class_code } : null,
    campus: row.campus_id ? { id: row.campus_id, name: row.campus_name } : null,
    roles: parseRoles(row.roles),
    status: row.status,
    author: { id: row.author_id, name: row.author_name },
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    ...(read === undefined ? {} : { read }),
  };
}

function baseQuery(conn = db) {
  return conn('announcements')
    .join('users as author', 'author.id', 'announcements.author_id')
    .leftJoin('subject_classes', 'subject_classes.id', 'announcements.class_id')
    .leftJoin('campuses', 'campuses.id', 'announcements.campus_id')
    .select(
      'announcements.*',
      'author.name as author_name',
      'subject_classes.name as class_name',
      'subject_classes.code as class_code',
      'campuses.name as campus_name',
    );
}

/** The classes and campuses that make an announcement relevant to this user. */
async function reach(user) {
  let classIds = [];
  let campusIds = [user.campusId];
  if (user.role === ROLES.STUDENT) {
    classIds = await db('enrollments').where({ student_id: user.id, status: 'active' }).pluck('class_id');
  } else if (user.role === ROLES.TEACHER) {
    classIds = await db('subject_classes').where({ teacher_id: user.id }).pluck('id');
  } else if (user.role === ROLES.PARENT) {
    const childCampuses = await db('guardian_links')
      .join('users', 'users.id', 'guardian_links.student_id')
      .where({ 'guardian_links.guardian_id': user.id, 'guardian_links.status': 'verified' })
      .pluck('users.campus_id');
    campusIds = [...new Set([...campusIds, ...childCampuses])];
  } else if (user.role === ROLES.ADMIN) {
    campusIds = [...new Set([...campusIds, ...(user.campusAccess ?? []).map((grant) => grant.campusId)])];
  }
  return { classIds, campusIds };
}

/**
 * Published announcements for this user, newest first, each marked read or unread (REQ-118, 122).
 * Administrators also see class announcements on their campuses.
 */
export async function listForUser(user, { limit = 50 } = {}) {
  const { classIds, campusIds } = await reach(user);
  const role = user.role;
  const query = baseQuery()
    .where('announcements.status', 'published')
    .where((where) => {
      if (classIds.length > 0) where.orWhere((w) => w.where('announcements.audience', 'class').whereIn('announcements.class_id', classIds));
      if (role === ROLES.ADMIN) {
        where.orWhere((w) => {
          w.where('announcements.audience', 'class');
          if (!isAcademyAdmin(user)) w.whereIn('subject_classes.campus_id', campusIds);
        });
      }
      where.orWhere((w) =>
        w.where('announcements.audience', 'campus').whereIn('announcements.campus_id', campusIds).whereRaw('JSON_CONTAINS(announcements.roles, ?)', [JSON.stringify(role)]),
      );
      where.orWhere((w) => w.where('announcements.audience', 'academy').whereRaw('JSON_CONTAINS(announcements.roles, ?)', [JSON.stringify(role)]));
    })
    .orderBy([{ column: 'announcements.published_at', order: 'desc' }, { column: 'announcements.id', order: 'desc' }])
    .limit(limit);
  const rows = await query;
  const read = new Set(
    rows.length === 0
      ? []
      : await db('announcement_reads').where({ user_id: user.id }).whereIn('announcement_id', rows.map((row) => row.id)).pluck('announcement_id'),
  );
  // Authors have read what they wrote.
  return rows.map((row) => toAnnouncement(row, { read: read.has(row.id) || row.author_id === user.id }));
}

/** What a teacher or administrator has posted, archived ones included, for managing them. */
export async function listManaged(user) {
  const query = baseQuery().whereNot('announcements.status', 'removed');
  if (user.role === ROLES.TEACHER) {
    query.where('announcements.author_id', user.id);
  } else if (!isAcademyAdmin(user)) {
    const { campusIds } = await reach(user);
    query.where((where) =>
      where
        .where('announcements.author_id', user.id)
        .orWhereIn('announcements.campus_id', campusIds)
        .orWhereIn('subject_classes.campus_id', campusIds),
    );
  }
  const rows = await query.orderBy([{ column: 'announcements.published_at', order: 'desc' }, { column: 'announcements.id', order: 'desc' }]);
  return rows.map((row) => toAnnouncement(row));
}

/** Teachers post to their classes; administrators to a class, a campus or the academy (REQ-115 to 117, 119). */
export async function createAnnouncement(user, input) {
  const values = { author_id: user.id, title: input.title, body: input.body, audience: input.audience };
  if (input.audience === 'class') {
    if (!input.classId) throw fieldError('classId', 'Choose the class.');
    if (!(await canAccessClass(user, input.classId, 'teach'))) throw new ScopeDeniedError('Class');
    values.class_id = input.classId;
  } else {
    if (user.role !== ROLES.ADMIN) throw new ForbiddenError('Only administrators can post to a whole campus or the academy.');
    if (!input.roles || input.roles.length === 0) throw fieldError('roles', 'Choose who should see it.');
    values.roles = JSON.stringify([...new Set(input.roles)]);
    if (input.audience === 'campus') {
      if (!input.campusId) throw fieldError('campusId', 'Choose the campus.');
      assertCanAdministerCampus(user, input.campusId);
      values.campus_id = input.campusId;
    } else if (!isAcademyAdmin(user)) {
      throw new ForbiddenError('Only academy-wide administrators can post to every campus.', 'CAMPUS_OUT_OF_SCOPE');
    }
  }
  const [id] = await db('announcements').insert(values);
  return toAnnouncement(await baseQuery().where('announcements.id', id).first());
}

/** The author, or an administrator of its campus, edits or archives it (REQ-120). */
export async function updateAnnouncement(user, id, changes) {
  const row = await loadManageable(user, id);
  const columns = { updated_at: new Date() };
  if (changes.title !== undefined) columns.title = changes.title;
  if (changes.body !== undefined) columns.body = changes.body;
  if (changes.status !== undefined) columns.status = changes.status;
  await db('announcements').where({ id: row.id }).update(columns);
  return toAnnouncement(await baseQuery().where('announcements.id', row.id).first());
}

/** Removes it from everyone's view; the record is kept (REQ-120). */
export async function removeAnnouncement(user, id) {
  const row = await loadManageable(user, id);
  await db('announcements').where({ id: row.id }).update({ status: 'removed', updated_at: new Date() });
}

/** Marks an announcement as read by this user (REQ-122). Reading it twice changes nothing. */
export async function markRead(user, id) {
  const visible = (await listForUser(user, { limit: 500 })).some((item) => item.id === id);
  if (!visible) throw new NotFoundError('Announcement');
  await db('announcement_reads').insert({ announcement_id: id, user_id: user.id }).onConflict(['announcement_id', 'user_id']).ignore();
}

async function loadManageable(user, id) {
  const row = await baseQuery().where('announcements.id', id).whereNot('announcements.status', 'removed').first();
  if (!row) throw new NotFoundError('Announcement');
  if (row.author_id === user.id) return row;
  if (user.role === ROLES.ADMIN) {
    if (row.audience === 'academy' && isAcademyAdmin(user)) return row;
    const campusId = row.audience === 'campus' ? row.campus_id : (await db('subject_classes').where({ id: row.class_id }).first('campus_id'))?.campus_id;
    if (campusId && canAdministerCampus(user, campusId)) return row;
  }
  throw new ScopeDeniedError('Announcement');
}

function fieldError(path, message) {
  return new BadRequestError('INVALID_ANNOUNCEMENT', message, [{ path, message }]);
}
