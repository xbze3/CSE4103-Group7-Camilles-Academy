/**
 * Students taking tests (REQ-56 to REQ-67) and the integrity controls that guard them:
 * the testing window, the attempt limit, the time limit and question randomisation.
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

function minutesFromNow(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

const QUESTIONS = [
  { type: 'multiple_choice', prompt: '2 + 2 = ?', maxMarks: 2, options: [{ text: '3' }, { text: '4', correct: true }] },
  { type: 'true_false', prompt: 'Zero is even.', maxMarks: 1, correctAnswer: true },
  { type: 'short_answer', prompt: 'Explain why.', maxMarks: 2 },
];

/** A published test in Diamond Maths; by default open now for an hour, 20-minute limit. */
async function publishedTest({ opensIn = -5, closesIn = 60, ...settings } = {}) {
  const created = await teacher.post('/api/assessments').send({
    classId: world.classes.diamondMath.id,
    title: 'Algebra quiz',
    timeLimitMinutes: 20,
    questions: QUESTIONS,
    ...settings,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const res = await teacher
    .post(`/api/assessments/${created.body.data.id}/publish`)
    .send({ opensAt: minutesFromNow(opensIn), closesAt: minutesFromNow(closesIn) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data;
}

async function start(agent, testId) {
  const res = await agent.post(`/api/assessments/${testId}/attempts`);
  assert.ok([200, 201].includes(res.status), JSON.stringify(res.body));
  return res.body.data;
}

/** Moves an attempt's deadline into the past, as if the time limit ran out. */
async function expire(attemptId) {
  await db('attempts')
    .where({ id: attemptId })
    .update({ deadline_at: new Date(Date.now() - 60_000) });
}

describe('starting an attempt (REQ-58, REQ-59)', () => {
  test('an enrolled student starts an attempt and sees questions without answer keys', async () => {
    const quiz = await publishedTest();
    const res = await student.post(`/api/assessments/${quiz.id}/attempts`);
    assert.equal(res.status, 201);
    const attempt = res.body.data;
    assert.equal(attempt.status, 'in_progress');
    assert.equal(attempt.attemptNumber, 1);
    assert.ok(attempt.startedAt);
    assert.ok(attempt.serverNow);
    assert.equal(attempt.questions.length, 3);
    const body = JSON.stringify(attempt);
    assert.ok(!body.includes('correct'), 'no answer keys reach the student');

    const started = new Date(attempt.startedAt).getTime();
    const deadline = new Date(attempt.deadlineAt).getTime();
    assert.ok(Math.abs(deadline - started - 20 * 60_000) < 2_000, 'deadline is start + time limit');

    const activity = await db('activity_events').where({ record_type: 'attempt', record_id: attempt.id });
    assert.deepEqual(activity.map((row) => row.event_type), ['ATTEMPT_STARTED']);
    assert.equal(activity[0].category, 'assessment_participation');
  });

  test('starting again while an attempt is open resumes it instead of using another attempt', async () => {
    const quiz = await publishedTest({ attemptLimit: 2 });
    const first = await start(student, quiz.id);
    const again = await student.post(`/api/assessments/${quiz.id}/attempts`);
    assert.equal(again.status, 200);
    assert.equal(again.body.data.id, first.id);
    assert.equal(await db('attempts').count('* as n').first().then((row) => Number(row.n)), 1);
  });

  test('students outside the class, teachers and parents cannot start attempts', async () => {
    const quiz = await publishedTest();
    const outsider = await signIn(world.users.diamondStudent3);
    expectError(await outsider.post(`/api/assessments/${quiz.id}/attempts`), 404, 'NOT_FOUND');
    const crane = await signIn(world.users.craneStudent);
    expectError(await crane.post(`/api/assessments/${quiz.id}/attempts`), 404, 'NOT_FOUND');
    expectError(await teacher.post(`/api/assessments/${quiz.id}/attempts`), 403, 'FORBIDDEN');
    const parent = await signIn(world.users.diamondParent);
    expectError(await parent.post(`/api/assessments/${quiz.id}/attempts`), 403, 'FORBIDDEN');
  });

  test('draft tests cannot be started', async () => {
    const created = await teacher
      .post('/api/assessments')
      .send({ classId: world.classes.diamondMath.id, title: 'Draft', questions: QUESTIONS });
    expectError(await student.post(`/api/assessments/${created.body.data.id}/attempts`), 404, 'NOT_FOUND');
  });

  test('the student list shows attempts used and the open attempt', async () => {
    const quiz = await publishedTest({ attemptLimit: 2 });
    const attempt = await start(student, quiz.id);
    const res = await student.get('/api/me/assessments');
    const mine = res.body.data.find((item) => item.id === quiz.id).myAttempts;
    assert.equal(mine.attemptsUsed, 1);
    assert.equal(mine.attemptLimit, 2);
    assert.equal(mine.inProgressAttemptId, attempt.id);
  });
});

describe('integrity control 1: controlled testing period (REQ-56)', () => {
  test('an attempt cannot start before the test opens', async () => {
    const quiz = await publishedTest({ opensIn: 30, closesIn: 90 });
    expectError(await student.post(`/api/assessments/${quiz.id}/attempts`), 409, 'ASSESSMENT_NOT_OPEN');
  });

  test('an attempt cannot start after the closing date', async () => {
    const quiz = await publishedTest();
    await db('tests').where({ id: quiz.id }).update({ closes_at: new Date(Date.now() - 1000) });
    expectError(await student.post(`/api/assessments/${quiz.id}/attempts`), 409, 'ASSESSMENT_CLOSED');
  });

  test('an attempt cannot start once the teacher closes the test', async () => {
    const quiz = await publishedTest();
    await teacher.post(`/api/assessments/${quiz.id}/close`);
    expectError(await student.post(`/api/assessments/${quiz.id}/attempts`), 409, 'ASSESSMENT_CLOSED');
  });

  test('an exception lets one student start outside the window', async () => {
    const quiz = await publishedTest({ opensIn: 30, closesIn: 90 });
    const granted = await teacher.post(`/api/assessments/${quiz.id}/exceptions`).send({
      studentId: world.users.diamondStudent.id,
      opensAt: minutesFromNow(-1),
      reason: 'Sitting early for a medical appointment.',
    });
    assert.equal(granted.status, 200, JSON.stringify(granted.body));
    assert.equal((await student.post(`/api/assessments/${quiz.id}/attempts`)).status, 201);

    const other = await signIn(world.users.diamondStudent2);
    expectError(await other.post(`/api/assessments/${quiz.id}/attempts`), 409, 'ASSESSMENT_NOT_OPEN');

    const audit = await db('audit_logs').where({ event_type: 'ASSESSMENT_EXCEPTION_GRANTED' }).first();
    assert.equal(audit.new_value.studentId, world.users.diamondStudent.id);
  });

  test('exceptions are for enrolled students, from the class teacher only', async () => {
    const quiz = await publishedTest();
    const body = { studentId: world.users.diamondStudent3.id, extraAttempts: 1, reason: 'Absent.' };
    expectError(await teacher.post(`/api/assessments/${quiz.id}/exceptions`).send(body), 400, 'NOT_ENROLLED');
    const otherTeacher = await signIn(world.users.diamondTeacher2);
    const enrolled = { ...body, studentId: world.users.diamondStudent.id };
    expectError(await otherTeacher.post(`/api/assessments/${quiz.id}/exceptions`).send(enrolled), 404, 'NOT_FOUND');
  });
});

describe('integrity control 2: attempt limit (REQ-66)', () => {
  test('a student cannot start more attempts than allowed', async () => {
    const quiz = await publishedTest({ attemptLimit: 1 });
    const attempt = await start(student, quiz.id);
    await student.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true });
    expectError(await student.post(`/api/assessments/${quiz.id}/attempts`), 409, 'ATTEMPT_LIMIT_REACHED');
  });

  test('extra attempts granted as an exception are honoured', async () => {
    const quiz = await publishedTest({ attemptLimit: 1 });
    const first = await start(student, quiz.id);
    await student.post(`/api/attempts/${first.id}/submit`).send({ confirm: true });
    await teacher
      .post(`/api/assessments/${quiz.id}/exceptions`)
      .send({ studentId: world.users.diamondStudent.id, extraAttempts: 1, reason: 'Power cut during attempt 1.' });
    const second = await student.post(`/api/assessments/${quiz.id}/attempts`);
    assert.equal(second.status, 201);
    assert.equal(second.body.data.attemptNumber, 2);
  });

  test('parallel start requests create only one attempt', async () => {
    const quiz = await publishedTest({ attemptLimit: 1 });
    const results = await Promise.all([1, 2, 3, 4].map(() => student.post(`/api/assessments/${quiz.id}/attempts`)));
    assert.ok(results.every((res) => [200, 201].includes(res.status)), results.map((res) => res.status).join());
    const rows = await db('attempts').where({ test_id: quiz.id });
    assert.equal(rows.length, 1);
  });
});

describe('integrity control 3: time limit (REQ-60, REQ-64)', () => {
  test('the deadline is capped by the closing date', async () => {
    const quiz = await publishedTest({ opensIn: -55, closesIn: 10, timeLimitMinutes: 30 });
    const attempt = await start(student, quiz.id);
    assert.equal(new Date(attempt.deadlineAt).getTime(), new Date(quiz.closesAt).getTime());
  });

  test('answers are refused after the deadline and the attempt is submitted with what was saved', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    const tf = attempt.questions.find((question) => question.type === 'true_false');
    await student.patch(`/api/attempts/${attempt.id}/responses`).send({ responses: [{ questionId: tf.id, answer: true }] });
    await expire(attempt.id);

    const late = attempt.questions.find((question) => question.type === 'short_answer');
    const res = await student
      .patch(`/api/attempts/${attempt.id}/responses`)
      .send({ responses: [{ questionId: late.id, answer: 'Too late' }] });
    expectError(res, 409, 'ATTEMPT_EXPIRED');

    const view = (await student.get(`/api/attempts/${attempt.id}`)).body.data;
    assert.equal(view.status, 'submitted');
    assert.equal(view.submitReason, 'time_expired');
    assert.equal(view.questions.find((question) => question.id === tf.id).answer, true);
    assert.equal(view.questions.find((question) => question.id === late.id).answer, null);
    const events = await db('activity_events').where({ record_id: attempt.id }).pluck('event_type');
    assert.deepEqual(events, ['ATTEMPT_STARTED', 'ATTEMPT_TIME_EXPIRED']);
  });

  test('an expired attempt is closed when the student list is loaded, freeing the next attempt', async () => {
    const quiz = await publishedTest({ attemptLimit: 2 });
    const first = await start(student, quiz.id);
    await expire(first.id);
    const second = await student.post(`/api/assessments/${quiz.id}/attempts`);
    assert.equal(second.status, 201);
    assert.equal(second.body.data.attemptNumber, 2);
    const closed = await db('attempts').where({ id: first.id }).first();
    assert.equal(closed.submit_reason, 'time_expired');
  });

  test('closing a test submits attempts still in progress', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    await teacher.post(`/api/assessments/${quiz.id}/close`);
    const row = await db('attempts').where({ id: attempt.id }).first();
    assert.equal(row.status, 'submitted');
    assert.equal(row.submit_reason, 'test_closed');
  });
});

describe('integrity control 4: question randomisation', () => {
  test('with shuffling on, attempts get different question orders that are kept on reload', async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      type: 'true_false',
      prompt: `Statement ${index + 1}`,
      maxMarks: 1,
      correctAnswer: true,
    }));
    const quiz = await publishedTest({ shuffleQuestions: true, questions: many });
    assert.equal(quiz.shuffleQuestions, true);
    const first = await start(student, quiz.id);
    const other = await start(await signIn(world.users.diamondStudent2), quiz.id);

    const order = (attempt) => attempt.questions.map((question) => question.id);
    const teacherOrder = quiz.questions.map((question) => question.id);
    assert.deepEqual([...order(first)].sort(), [...teacherOrder].sort(), 'same questions');
    // 8! orders: three identical orders in a row would mean shuffling is not happening.
    const reloaded = (await student.get(`/api/attempts/${first.id}`)).body.data;
    assert.deepEqual(order(reloaded), order(first), 'order is fixed for the attempt');
    assert.ok(
      order(first).join() !== teacherOrder.join() || order(other).join() !== teacherOrder.join(),
      'at least one attempt is out of the teacher order',
    );
    assert.deepEqual(reloaded.questions.map((question) => question.number), [1, 2, 3, 4, 5, 6, 7, 8]);
  });

  test('without shuffling, questions keep the teacher order', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    assert.deepEqual(
      attempt.questions.map((question) => question.id),
      quiz.questions.map((question) => question.id),
    );
  });
});

describe('saving, reviewing and submitting (REQ-61 to REQ-65, REQ-67)', () => {
  test('answers are saved, shown back for review and replaced one at a time', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    const [mc, tf, sa] = ['multiple_choice', 'true_false', 'short_answer'].map((type) =>
      attempt.questions.find((question) => question.type === type),
    );
    const correctOption = mc.options.find((option) => option.text === '4');
    let res = await student.patch(`/api/attempts/${attempt.id}/responses`).send({
      responses: [
        { questionId: mc.id, answer: correctOption.id },
        { questionId: tf.id, answer: false },
      ],
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    res = await student
      .patch(`/api/attempts/${attempt.id}/responses`)
      .send({ responses: [{ questionId: sa.id, answer: 'Because 4 is 2 times 2.' }] });

    const answers = Object.fromEntries(res.body.data.questions.map((question) => [question.id, question.answer]));
    assert.deepEqual(answers, { [mc.id]: correctOption.id, [tf.id]: false, [sa.id]: 'Because 4 is 2 times 2.' });
  });

  test('answers must suit the question type and belong to the attempt', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    const mc = attempt.questions.find((question) => question.type === 'multiple_choice');
    const save = (responses) => student.patch(`/api/attempts/${attempt.id}/responses`).send({ responses });
    expectError(await save([{ questionId: mc.id, answer: 99 }]), 400, 'INVALID_ANSWER');
    expectError(await save([{ questionId: mc.id, answer: 'four' }]), 400, 'INVALID_ANSWER');
    expectError(await save([{ questionId: 999999, answer: true }]), 400, 'INVALID_ANSWER');
  });

  test('submitting needs confirmation, and submitted answers cannot change', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    expectError(await student.post(`/api/attempts/${attempt.id}/submit`).send({}), 400, 'VALIDATION_ERROR');

    const res = await student.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'submitted');
    assert.equal(res.body.data.submitReason, 'student');
    assert.ok(res.body.data.submittedAt);

    const tf = attempt.questions.find((question) => question.type === 'true_false');
    expectError(
      await student.patch(`/api/attempts/${attempt.id}/responses`).send({ responses: [{ questionId: tf.id, answer: true }] }),
      409,
      'ATTEMPT_SUBMITTED',
    );
    expectError(await student.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true }), 409, 'ATTEMPT_SUBMITTED');
  });

  test("students cannot read or change another student's attempt", async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    const other = await signIn(world.users.diamondStudent2);
    expectError(await other.get(`/api/attempts/${attempt.id}`), 404, 'NOT_FOUND');
    expectError(await other.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true }), 404, 'NOT_FOUND');
  });
});

describe('participation results (REQ-125, REQ-126, REQ-128)', () => {
  test('the teacher sees who completed, who is attempting and who has not started', async () => {
    const quiz = await publishedTest();
    const attempt = await start(student, quiz.id);
    await student.post(`/api/attempts/${attempt.id}/submit`).send({ confirm: true });

    const res = await teacher.get(`/api/assessments/${quiz.id}/results`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(res.body.data.summary, { enrolled: 2, completed: 1, inProgress: 0, notAttempted: 1 });
    const byStudent = Object.fromEntries(res.body.data.students.map((row) => [row.student.id, row]));
    assert.equal(byStudent[world.users.diamondStudent.id].participation, 'completed');
    assert.equal(byStudent[world.users.diamondStudent2.id].participation, 'not_attempted');

    // The teacher can open the attempt itself.
    const view = await teacher.get(`/api/attempts/${attempt.id}`);
    assert.equal(view.status, 200);
    assert.equal(view.body.data.studentId, world.users.diamondStudent.id);
  });

  test('results are limited to the class teacher and campus administrators', async () => {
    const quiz = await publishedTest();
    for (const user of [world.users.diamondTeacher2, world.users.craneAdmin]) {
      const agent = await signIn(user);
      expectError(await agent.get(`/api/assessments/${quiz.id}/results`), 404, 'NOT_FOUND');
    }
    const admin = await signIn(world.users.diamondAdmin);
    assert.equal((await admin.get(`/api/assessments/${quiz.id}/results`)).status, 200);
    expectError(await student.get(`/api/assessments/${quiz.id}/results`), 403, 'FORBIDDEN');
  });
});
