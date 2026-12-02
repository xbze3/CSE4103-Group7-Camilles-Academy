/**
 * Marking, releasing results and the gradebook (REQ-77 to REQ-99, REQ-110 to REQ-113).
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;
let teacher;
let student;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
  teacher = await signIn(world.users.diamondTeacher);
  student = await signIn(world.users.diamondStudent);
});

after(teardown);

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();

async function publishedTest() {
  const created = await teacher.post('/api/assessments').send({
    classId: world.classes.diamondMath.id,
    title: 'Algebra quiz',
    timeLimitMinutes: 20,
    attemptLimit: 2,
    questions: [
      { type: 'multiple_choice', prompt: '2 + 2 = ?', maxMarks: 2, options: [{ text: '3' }, { text: '4', correct: true }] },
      { type: 'true_false', prompt: 'Zero is even.', maxMarks: 1, correctAnswer: true },
      { type: 'short_answer', prompt: 'Explain why.', maxMarks: 2 },
    ],
  });
  const res = await teacher
    .post(`/api/assessments/${created.body.data.id}/publish`)
    .send({ opensAt: minutesFromNow(-5), closesAt: minutesFromNow(60) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data;
}

/** Takes the test as `agent` with the given answers by question type, and submits. */
async function takeTest(agent, quiz, { mc, tf, sa }) {
  const attempt = (await agent.post(`/api/assessments/${quiz.id}/attempts`)).body.data;
  const byType = (type) => attempt.questions.find((question) => question.type === type);
  const option = byType('multiple_choice').options.find((item) => item.text === mc);
  const responses = [
    { questionId: byType('multiple_choice').id, answer: option ? option.id : null },
    { questionId: byType('true_false').id, answer: tf },
    { questionId: byType('short_answer').id, answer: sa },
  ];
  await agent.patch(`/api/attempts/${attempt.id}/responses`).send({ responses });
  const submitted = await agent.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
  return { attempt: submitted.body.data, saId: byType('short_answer').id, mcId: byType('multiple_choice').id };
}

describe('automatic marking (REQ-77 to REQ-80)', () => {
  test('choices are marked on submission and short answers wait for the teacher', async () => {
    const quiz = await publishedTest();
    const { attempt } = await takeTest(student, quiz, { mc: '4', tf: false, sa: 'Because it divides by two.' });

    const grade = await db('grades').where({ attempt_id: attempt.id }).first();
    assert.equal(grade.status, 'needs_marking');
    assert.equal(grade.marks, null, 'no total while an answer is unmarked');
    assert.equal(Number(grade.max_marks), 5);
    const marks = await db('responses').where({ attempt_id: attempt.id }).pluck('marks_awarded');
    assert.deepEqual(marks.map((value) => (value == null ? null : Number(value))).sort(), [0, 2, null].sort());
  });

  test('an attempt with no short answer to mark is marked straight away', async () => {
    const quiz = await publishedTest();
    const { attempt } = await takeTest(student, quiz, { mc: '4', tf: true, sa: '' });
    const grade = await db('grades').where({ attempt_id: attempt.id }).first();
    assert.equal(grade.status, 'marked');
    assert.equal(Number(grade.marks), 3);
  });

  test('marks and answer keys stay hidden from the student until release (REQ-82, REQ-90)', async () => {
    const quiz = await publishedTest();
    const { attempt } = await takeTest(student, quiz, { mc: '4', tf: true, sa: '' });
    const view = (await student.get(`/api/attempts/${attempt.id}`)).body.data;
    assert.deepEqual(view.grade, { status: 'awaiting_release' });
    assert.ok(view.questions.every((question) => question.marking === undefined));
    assert.deepEqual((await student.get('/api/me/grades')).body.data, []);
  });
});

describe('marking and releasing (REQ-81 to REQ-91)', () => {
  test('the teacher marks the short answer from the queue, then releases the results', async () => {
    const quiz = await publishedTest();
    const { attempt, saId } = await takeTest(student, quiz, { mc: '4', tf: true, sa: 'Because it divides by two.' });

    const queue = (await teacher.get('/api/grading/queue')).body.data;
    assert.equal(queue.length, 1);
    assert.equal(queue[0].attemptId, attempt.id);
    assert.equal(queue[0].pendingAnswers, 1);

    const marked = await teacher
      .put(`/api/attempts/${attempt.id}/marks`)
      .send({ responses: [{ questionId: saId, marks: 1.5, feedback: 'Say what "even" means.' }], feedback: 'Good work.' });
    assert.equal(marked.status, 200, JSON.stringify(marked.body));
    assert.equal(marked.body.data.grade.status, 'marked');
    assert.equal(marked.body.data.grade.marks, 4.5);
    assert.equal(marked.body.data.questions.find((question) => question.id === saId).marking.marks, 1.5);
    assert.deepEqual((await teacher.get('/api/grading/queue')).body.data, []);

    const released = await teacher.post('/api/grades/publish').send({ assessmentId: quiz.id });
    assert.deepEqual(released.body.data, { published: 1, stillNeedMarking: 0 });

    const mine = (await student.get('/api/me/grades')).body.data;
    assert.equal(mine.length, 1);
    assert.equal(mine[0].marks, 4.5);
    assert.equal(mine[0].percent, 90);
    assert.equal(mine[0].feedback, 'Good work.');

    const view = (await student.get(`/api/attempts/${attempt.id}`)).body.data;
    assert.equal(view.grade.status, 'published');
    const mcQuestion = view.questions.find((question) => question.type === 'multiple_choice');
    assert.equal(mcQuestion.marking.correctAnswer, mcQuestion.options.find((option) => option.text === '4').id);
  });

  test('marks out of range are refused (REQ-87)', async () => {
    const quiz = await publishedTest();
    const { attempt, saId } = await takeTest(student, quiz, { mc: '4', tf: true, sa: 'Text' });
    const res = await teacher.put(`/api/attempts/${attempt.id}/marks`).send({ responses: [{ questionId: saId, marks: 3 }] });
    expectError(res, 400, 'INVALID_MARKS');
  });

  test('unmarked attempts are not released with the rest', async () => {
    const quiz = await publishedTest();
    await takeTest(student, quiz, { mc: '4', tf: true, sa: '' });
    await takeTest(await signIn(world.users.diamondStudent2), quiz, { mc: '3', tf: true, sa: 'Needs marking' });
    const released = await teacher.post('/api/grades/publish').send({ assessmentId: quiz.id });
    assert.deepEqual(released.body.data, { published: 1, stillNeedMarking: 1 });
  });

  test('correcting an automatic mark is kept in the history and the audit log (REQ-83, REQ-97)', async () => {
    const quiz = await publishedTest();
    const { attempt, mcId } = await takeTest(student, quiz, { mc: '3', tf: true, sa: '' });
    await teacher.put(`/api/attempts/${attempt.id}/marks`).send({ responses: [{ questionId: mcId, marks: 1 }] });

    const history = await db('grade_history').where({ question_id: mcId }).first();
    assert.equal(Number(history.old_marks), 0);
    assert.equal(Number(history.new_marks), 1);
    assert.equal(history.changed_by, world.users.diamondTeacher.id);
    const audit = await db('audit_logs').where({ event_type: 'GRADE_CHANGED' }).first();
    assert.deepEqual(audit.new_value, { questionId: mcId, marks: 1 });
  });

  test('only the class teacher can mark or release', async () => {
    const quiz = await publishedTest();
    const { attempt, saId } = await takeTest(student, quiz, { mc: '4', tf: true, sa: 'x' });
    const other = await signIn(world.users.diamondTeacher2);
    expectError(await other.put(`/api/attempts/${attempt.id}/marks`).send({ responses: [{ questionId: saId, marks: 1 }] }), 404, 'NOT_FOUND');
    expectError(await other.post('/api/grades/publish').send({ assessmentId: quiz.id }), 404, 'NOT_FOUND');
    expectError(await student.put(`/api/attempts/${attempt.id}/marks`).send({ responses: [{ questionId: saId, marks: 1 }] }), 403, 'FORBIDDEN');
    assert.deepEqual((await other.get('/api/grading/queue')).body.data, []);
  });
});

describe('gradebook (REQ-92 to REQ-99)', () => {
  test('shows marks, unmarked work and work not yet submitted differently', async () => {
    const quiz = await publishedTest();
    await takeTest(student, quiz, { mc: '4', tf: true, sa: 'Needs marking' });

    const res = await teacher.get(`/api/classes/${world.classes.diamondMath.id}/gradebook`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { columns, rows } = res.body.data;
    assert.equal(columns.length, 1);
    const key = columns[0].key;
    const cell = (userId) => rows.find((row) => row.student.id === userId).cells[key];
    assert.equal(cell(world.users.diamondStudent.id).status, 'needs_marking');
    assert.equal(cell(world.users.diamondStudent.id).marks, null);
    assert.equal(cell(world.users.diamondStudent2.id).status, 'not_submitted');
  });

  test('manual marks appear as their own column and can be released', async () => {
    const classId = world.classes.diamondMath.id;
    const created = await teacher.post(`/api/classes/${classId}/grades/manual`).send({
      studentId: world.users.diamondStudent.id,
      title: 'Oral presentation',
      maxMarks: 10,
      marks: 8,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const book = (await teacher.get(`/api/classes/${classId}/gradebook`)).body.data;
    const row = book.rows.find((item) => item.student.id === world.users.diamondStudent.id);
    assert.equal(row.cells['manual:Oral presentation'].marks, 8);
    assert.equal(row.overall.percent, 80);

    await teacher.post('/api/grades/publish').send({ classId, title: 'Oral presentation' });
    const mine = (await student.get('/api/me/grades')).body.data;
    assert.equal(mine[0].title, 'Oral presentation');

    const changed = await teacher.patch(`/api/grades/${created.body.data.id}`).send({ marks: 9 });
    assert.equal(changed.body.data.marks, 9);
    assert.equal((await db('grade_history').where({ grade_id: created.body.data.id })).length, 1);
  });

  test('students outside the class cannot be given manual marks', async () => {
    const res = await teacher.post(`/api/classes/${world.classes.diamondMath.id}/grades/manual`).send({
      studentId: world.users.diamondStudent3.id,
      title: 'Oral presentation',
      maxMarks: 10,
      marks: 8,
    });
    expectError(res, 400, 'NOT_ENROLLED');
  });
});

describe('parents see their own child only (REQ-110 to REQ-113)', () => {
  test('a verified parent sees released results; other children are not found', async () => {
    const quiz = await publishedTest();
    await takeTest(student, quiz, { mc: '4', tf: true, sa: '' });
    await teacher.post('/api/grades/publish').send({ assessmentId: quiz.id });

    const parent = await signIn(world.users.diamondParent);
    const results = await parent.get(`/api/students/${world.users.diamondStudent.id}/results`);
    assert.equal(results.status, 200);
    assert.equal(results.body.data.length, 1);
    assert.equal(results.body.data[0].marks, 3);
    expectError(await parent.get(`/api/students/${world.users.diamondStudent2.id}/results`), 404, 'NOT_FOUND');
  });
});
