/**
 * In-platform notifications (SRS F17, REQ-121): newly published resources, released results and
 * approaching deadlines.
 *
 * Resource and result notifications are stored when the event happens. Deadline reminders are
 * worked out when the list is read (tests and assignments due within two days that the student has
 * not finished), so they are always current; they show in the list but do not count as unread.
 */
import { db } from '../../db/knex.js';
import { ROLES } from '../access/roles.js';

const DUE_SOON_MS = 2 * 24 * 3_600_000;

/** Stores one notification per user. Call inside the transaction of the event. */
export async function notify(conn, userIds, { kind, title, link }) {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  await conn('notifications').insert(unique.map((userId) => ({ user_id: userId, kind, title: title.slice(0, 300), link })));
}

/** Tells enrolled students that a resource was published in their class. */
export async function resourcePublished(conn, resource) {
  const cls = await conn('subject_classes').where({ id: resource.class_id }).first('name');
  const students = await conn('enrollments').where({ class_id: resource.class_id, status: 'active' }).pluck('student_id');
  await notify(conn, students, {
    kind: 'resource_published',
    title: `New in ${cls.name}: ${resource.title}`,
    link: `/classes/${resource.class_id}?tab=resources`,
  });
}

/**
 * Tells students, and their verified parents, that results were released.
 * @param releases [{ studentId, title, studentLink }]
 */
export async function resultsReleased(conn, releases) {
  if (releases.length === 0) return;
  const studentIds = [...new Set(releases.map((item) => item.studentId))];
  const guardians = await conn('guardian_links').whereIn('student_id', studentIds).where({ status: 'verified' }).select('guardian_id', 'student_id');
  for (const item of releases) {
    await notify(conn, [item.studentId], { kind: 'results_released', title: `Results released: ${item.title}`, link: item.studentLink });
    const parents = guardians.filter((link) => link.student_id === item.studentId).map((link) => link.guardian_id);
    await notify(conn, parents, { kind: 'results_released', title: `Results released: ${item.title}`, link: `/parent/children/${item.studentId}` });
  }
}

/** The user's notifications, newest first, with deadline reminders for students. */
export async function listForUser(user, now = new Date()) {
  const stored = await db('notifications').where({ user_id: user.id }).orderBy([{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }]).limit(30);
  const items = stored.map((row) => ({
    id: String(row.id),
    kind: row.kind,
    title: row.title,
    link: row.link,
    createdAt: row.created_at,
    read: row.read_at != null,
  }));
  const reminders = user.role === ROLES.STUDENT ? await dueSoon(user.id, now) : [];
  return { unread: items.filter((item) => !item.read).length, reminders, items };
}

/** Marks some notifications, or all of them, as read. */
export async function markRead(user, ids) {
  const query = db('notifications').where({ user_id: user.id }).whereNull('read_at');
  if (ids) query.whereIn('id', ids);
  await query.update({ read_at: new Date() });
}

/** Tests closing and assignments due in the next two days that the student has not finished. */
async function dueSoon(studentId, now) {
  const until = new Date(now.getTime() + DUE_SOON_MS);
  const classes = await db('enrollments').where({ student_id: studentId, status: 'active' }).pluck('class_id');
  if (classes.length === 0) return [];
  const [tests, assignments] = await Promise.all([
    db('tests')
      .join('subject_classes', 'subject_classes.id', 'tests.class_id')
      .whereIn('tests.class_id', classes)
      .where('tests.status', 'published')
      .where('tests.opens_at', '<=', now)
      .whereBetween('tests.closes_at', [now, until])
      .whereNotExists(db('attempts').whereRaw('attempts.test_id = tests.id').where({ 'attempts.student_id': studentId, 'attempts.status': 'submitted' }))
      .select('tests.id', 'tests.title', 'tests.class_id', 'tests.closes_at', 'subject_classes.name as class_name'),
    db('assignments')
      .join('subject_classes', 'subject_classes.id', 'assignments.class_id')
      .whereIn('assignments.class_id', classes)
      .where('assignments.status', 'published')
      .whereBetween('assignments.due_at', [now, until])
      .whereNotExists(db('assignment_submissions').whereRaw('assignment_submissions.assignment_id = assignments.id').where({ 'assignment_submissions.student_id': studentId }))
      .select('assignments.id', 'assignments.title', 'assignments.class_id', 'assignments.due_at', 'subject_classes.name as class_name'),
  ]);
  return [
    ...tests.map((test) => ({ id: `test-${test.id}`, kind: 'test_closing', title: `${test.title} closes soon (${test.class_name})`, link: '/assessments', dueAt: test.closes_at })),
    ...assignments.map((item) => ({
      id: `assignment-${item.id}`,
      kind: 'assignment_due',
      title: `${item.title} is due soon (${item.class_name})`,
      link: `/classes/${item.class_id}?tab=assignments`,
      dueAt: item.due_at,
    })),
  ].sort((a, b) => a.dueAt - b.dueAt);
}
