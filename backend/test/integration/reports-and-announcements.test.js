/**
 * Academic reports (REQ-100 to REQ-107), announcements (REQ-115 to REQ-120, REQ-122) and
 * notifications (REQ-121).
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;
let teacher;
let student;
let classId;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
  classId = world.classes.diamondMath.id;
  teacher = await signIn(world.users.diamondTeacher);
  student = await signIn(world.users.diamondStudent);
});

after(teardown);

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();

/** A published test the student has taken and the teacher has marked (not released). */
async function markedTest() {
  const created = await teacher.post('/api/assessments').send({
    classId,
    title: 'Algebra quiz',
    questions: [{ type: 'true_false', prompt: 'Zero is even.', maxMarks: 2, correctAnswer: true }],
  });
  const quiz = (await teacher.post(`/api/assessments/${created.body.data.id}/publish`).send({ opensAt: minutesFromNow(-5), closesAt: minutesFromNow(60) })).body.data;
  const attempt = (await student.post(`/api/assessments/${quiz.id}/attempts`)).body.data;
  await student.patch(`/api/attempts/${attempt.id}/responses`).send({ responses: [{ questionId: attempt.questions[0].id, answer: true }] });
  await student.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true });
  return quiz;
}

describe('academic reports (REQ-100 to REQ-107)', () => {
  test('teachers see unreleased marks as not final, and they do not count (REQ-106)', async () => {
    await markedTest();
    const res = await teacher.post('/api/reports/preview').send({ classId });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const kezia = res.body.data.students.find((entry) => entry.student.id === world.users.diamondStudent.id);
    const item = kezia.classes[0].items[0];
    assert.equal(item.status, 'not_final');
    assert.equal(item.marks, 2);
    assert.equal(kezia.overall.percent, null, 'nothing final yet');
    assert.equal(res.body.data.incomplete, true);
  });

  test('released marks are final and counted; students and parents see only released work (REQ-107)', async () => {
    const quiz = await markedTest();
    assert.deepEqual((await student.post('/api/reports/preview').send({})).body.data.students[0].classes[0].items, []);

    await teacher.post('/api/grades/publish').send({ assessmentId: quiz.id });
    const mine = (await student.post('/api/reports/preview').send({})).body.data.students[0];
    assert.equal(mine.classes[0].items[0].status, 'final');
    assert.equal(mine.overall.percent, 100);

    const parent = await signIn(world.users.diamondParent);
    const child = await parent.post('/api/reports/preview').send({ studentId: world.users.diamondStudent.id });
    assert.equal(child.body.data.students[0].overall.percent, 100);
    expectError(await parent.post('/api/reports/preview').send({ studentId: world.users.diamondStudent2.id }), 404, 'NOT_FOUND');
    expectError(await student.post('/api/reports/preview').send({ studentId: world.users.diamondStudent2.id }), 404, 'NOT_FOUND');
  });

  test('filters stay within access (REQ-102)', async () => {
    const other = await signIn(world.users.diamondTeacher2);
    expectError(await other.post('/api/reports/preview').send({ classId }), 404, 'NOT_FOUND');
    assert.equal((await teacher.post('/api/reports/preview').send({})).status, 200, 'a teacher may report on all their classes');
    expectError(await (await signIn(world.users.academyAdmin)).post('/api/reports/preview').send({}), 400, 'FILTER_REQUIRED');
    const crane = await signIn(world.users.craneAdmin);
    expectError(await crane.post('/api/reports/preview').send({ classId }), 404, 'NOT_FOUND');
    const admin = await signIn(world.users.diamondAdmin);
    const byCampus = await admin.post('/api/reports/preview').send({ campusId: world.campus.DIA });
    assert.equal(byCampus.status, 200);
    assert.ok(byCampus.body.data.students.length >= 2);
  });

  test('the report downloads as a PDF (REQ-105)', async () => {
    await markedTest();
    const res = await teacher
      .post('/api/reports/pdf')
      .send({ studentId: world.users.diamondStudent.id })
      .buffer(true)
      .parse((r, done) => {
        const chunks = [];
        r.on('data', (chunk) => chunks.push(chunk));
        r.on('end', () => done(null, Buffer.concat(chunks)));
      });
    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'application/pdf');
    assert.match(res.headers['content-disposition'], /report-.*\.pdf/);
    assert.equal(res.body.subarray(0, 4).toString(), '%PDF');
  });
});

describe('announcements (REQ-115 to REQ-120, REQ-122)', () => {
  test('a teacher posts to their class; enrolled students see it and it starts unread', async () => {
    const posted = await teacher.post('/api/announcements').send({ title: 'Quiz on Friday', body: 'Revise chapter 3.', audience: 'class', classId });
    assert.equal(posted.status, 201, JSON.stringify(posted.body));
    assert.equal((await teacher.get('/api/announcements')).body.data[0].read, true, 'the author has read it');
    assert.equal(posted.body.data.author.name, 'DiamondTeacher');

    const seen = (await student.get('/api/announcements')).body.data;
    assert.equal(seen.length, 1);
    assert.equal(seen[0].read, false);
    assert.equal((await student.post(`/api/announcements/${seen[0].id}/read`)).status, 204);
    assert.equal((await student.get('/api/announcements')).body.data[0].read, true);

    const outsider = await signIn(world.users.diamondStudent3);
    assert.deepEqual((await outsider.get('/api/announcements')).body.data, []);
  });

  test('teachers can only post to classes they teach, never to a campus', async () => {
    const other = await signIn(world.users.diamondTeacher2);
    expectError(await other.post('/api/announcements').send({ title: 'x', body: 'y', audience: 'class', classId }), 404, 'NOT_FOUND');
    expectError(await teacher.post('/api/announcements').send({ title: 'x', body: 'y', audience: 'campus', campusId: world.campus.DIA, roles: ['student'] }), 403, 'FORBIDDEN');
    expectError(await student.post('/api/announcements').send({ title: 'x', body: 'y', audience: 'class', classId }), 403, 'FORBIDDEN');
  });

  test('administrators post to a campus or the academy, for chosen roles', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    await admin.post('/api/announcements').send({ title: 'Diamond sports day', body: 'Friday.', audience: 'campus', campusId: world.campus.DIA, roles: ['student', 'parent'] });
    expectError(
      await admin.post('/api/announcements').send({ title: 'x', body: 'y', audience: 'campus', campusId: world.campus.CRA, roles: ['student'] }),
      403,
      'CAMPUS_OUT_OF_SCOPE',
    );
    expectError(await admin.post('/api/announcements').send({ title: 'x', body: 'y', audience: 'academy', roles: ['student'] }), 403, 'CAMPUS_OUT_OF_SCOPE');

    const academy = await signIn(world.users.academyAdmin);
    await academy.post('/api/announcements').send({ title: 'Term dates', body: 'Term ends 18 Dec.', audience: 'academy', roles: ['teacher'] });

    const titles = async (agent) => (await agent.get('/api/announcements')).body.data.map((item) => item.title).sort();
    assert.deepEqual(await titles(student), ['Diamond sports day']);
    assert.deepEqual(await titles(await signIn(world.users.diamondParent)), ['Diamond sports day']);
    assert.deepEqual(await titles(teacher), ['Term dates']);
    assert.deepEqual(await titles(await signIn(world.users.craneStudent)), []);
  });

  test('the author edits, archives and removes; others cannot', async () => {
    const posted = (await teacher.post('/api/announcements').send({ title: 'Quiz', body: 'Friday.', audience: 'class', classId })).body.data;
    const edited = await teacher.patch(`/api/announcements/${posted.id}`).send({ body: 'Moved to Monday.' });
    assert.equal(edited.body.data.body, 'Moved to Monday.');
    const other = await signIn(world.users.diamondTeacher2);
    expectError(await other.patch(`/api/announcements/${posted.id}`).send({ status: 'archived' }), 404, 'NOT_FOUND');

    await teacher.patch(`/api/announcements/${posted.id}`).send({ status: 'archived' });
    assert.deepEqual((await student.get('/api/announcements')).body.data, []);
    assert.equal((await teacher.delete(`/api/announcements/${posted.id}`)).status, 204);
    assert.equal((await db('announcements').where({ id: posted.id }).first()).status, 'removed');
  });
});

describe('notifications (REQ-121)', () => {
  test('students are told about new resources and released results; parents about results', async () => {
    await teacher
      .post(`/api/classes/${classId}/resources`)
      .field('title', 'Notes')
      .field('kind', 'link')
      .field('url', 'https://example.org/notes')
      .field('published', 'true');
    const quiz = await markedTest();
    await teacher.post('/api/grades/publish').send({ assessmentId: quiz.id });

    const mine = (await student.get('/api/me/notifications')).body.data;
    assert.deepEqual(mine.items.map((item) => item.kind).sort(), ['resource_published', 'results_released']);
    assert.equal(mine.unread, 2);
    const parent = (await (await signIn(world.users.diamondParent)).get('/api/me/notifications')).body.data;
    assert.deepEqual(parent.items.map((item) => item.kind), ['results_released']);

    assert.equal((await student.post('/api/me/notifications/read').send({})).status, 204);
    assert.equal((await student.get('/api/me/notifications')).body.data.unread, 0);
  });

  test('students get reminders for tests closing and assignments due within two days', async () => {
    const created = await teacher.post('/api/assessments').send({
      classId,
      title: 'Closing soon',
      questions: [{ type: 'true_false', prompt: 'Zero is even.', maxMarks: 1, correctAnswer: true }],
    });
    await teacher.post(`/api/assessments/${created.body.data.id}/publish`).send({ opensAt: minutesFromNow(-5), closesAt: minutesFromNow(600) });
    await teacher.post(`/api/classes/${classId}/assignments`).send({
      title: 'Essay',
      instructions: 'Write it.',
      dueAt: minutesFromNow(120),
      maxMarks: 10,
      allowLate: false,
      allowResubmission: false,
      status: 'published',
    });
    const reminders = (await student.get('/api/me/notifications')).body.data.reminders;
    assert.deepEqual(reminders.map((item) => item.kind).sort(), ['assignment_due', 'test_closing']);
  });
});
