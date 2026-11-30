import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;
let teacher;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
  teacher = await signIn(world.users.diamondTeacher);
});

after(teardown);

function minutesFromNow(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

function newAssessment(overrides = {}) {
  return {
    classId: world.classes.diamondMath.id,
    title: 'Algebra quiz',
    instructions: 'Answer every question.',
    timeLimitMinutes: 20,
    questions: [
      { type: 'multiple_choice', prompt: '2 + 2 = ?', maxMarks: 2, options: [{ text: '3' }, { text: '4', correct: true }] },
      { type: 'true_false', prompt: 'Zero is even.', maxMarks: 1, correctAnswer: true },
      { type: 'short_answer', prompt: 'Explain why.', maxMarks: 2 },
    ],
    ...overrides,
  };
}

async function createDraft(overrides) {
  const res = await teacher.post('/api/assessments').send(newAssessment(overrides));
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

/** A published test; by default it opened 5 minutes ago and closes in an hour. */
async function createPublished({ opensIn = -5, closesIn = 60 } = {}) {
  const draft = await createDraft();
  const res = await teacher
    .post(`/api/assessments/${draft.id}/publish`)
    .send({ opensAt: minutesFromNow(opensIn), closesAt: minutesFromNow(closesIn) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data;
}

describe('creating and editing tests (REQ-50 to REQ-54)', () => {
  test('the class teacher saves a draft with questions and answer keys', async () => {
    const draft = await createDraft();
    assert.equal(draft.status, 'draft');
    assert.equal(draft.availability, null);
    assert.equal(draft.attemptLimit, 1, 'uses the defaultAttemptLimit setting');
    assert.equal(draft.questionCount, 3);
    assert.equal(draft.totalMarks, 5);
    assert.deepEqual(draft.questions[0].options, [
      { id: 1, text: '3', correct: false },
      { id: 2, text: '4', correct: true },
    ]);
    assert.equal(draft.questions[1].correctAnswer, true);

    const audit = await db('audit_logs').where({ event_type: 'ASSESSMENT_CREATED' }).first();
    assert.equal(audit.campus_id, world.campus.DIA);
    assert.equal(audit.new_value.questionCount, 3);
  });

  test('only the assigned teacher can create tests for a class', async () => {
    for (const other of [world.users.diamondTeacher2, world.users.craneTeacher]) {
      const agent = await signIn(other);
      expectError(await agent.post('/api/assessments').send(newAssessment()), 404, 'NOT_FOUND');
    }
  });

  test('question types and marks are validated', async () => {
    const badMarks = newAssessment({ questions: [{ type: 'short_answer', prompt: 'Why?', maxMarks: 0.3 }] });
    expectError(await teacher.post('/api/assessments').send(badMarks), 400, 'VALIDATION_ERROR');
    const badType = newAssessment({ questions: [{ type: 'essay', prompt: 'Why?' }] });
    expectError(await teacher.post('/api/assessments').send(badType), 400, 'VALIDATION_ERROR');
  });

  test('a draft can be edited and its questions replaced', async () => {
    const draft = await createDraft();
    const res = await teacher
      .patch(`/api/assessments/${draft.id}`)
      .send({ title: 'Algebra quiz 1', questions: [{ type: 'short_answer', prompt: 'Show your working.', maxMarks: 4 }] });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.title, 'Algebra quiz 1');
    assert.equal(res.body.data.questionCount, 1);
    assert.equal(res.body.data.totalMarks, 4);

    const audit = await db('audit_logs').where({ event_type: 'ASSESSMENT_UPDATED' }).first();
    assert.equal(audit.old_value.questionCount, 3);
    assert.equal(audit.new_value.questionCount, 1);
  });

  test('tests in archived classes are read-only', async () => {
    const draft = await createDraft();
    const admin = await signIn(world.users.diamondAdmin);
    assert.equal((await admin.post(`/api/classes/${world.classes.diamondMath.id}/archive`)).status, 200);
    expectError(await teacher.patch(`/api/assessments/${draft.id}`).send({ title: 'X' }), 409, 'CLASS_ARCHIVED');
    expectError(await teacher.post('/api/assessments').send(newAssessment()), 409, 'CLASS_ARCHIVED');
    assert.equal((await teacher.get(`/api/assessments/${draft.id}`)).status, 200);
  });
});

describe('publishing and closing (REQ-55 to REQ-57)', () => {
  test('publishing lists every problem at once and leaves the draft unchanged', async () => {
    const draft = await createDraft({
      questions: [
        { type: 'multiple_choice', prompt: 'Pick one', maxMarks: 1, options: [{ text: 'a' }, { text: 'b' }] },
        { type: 'true_false', prompt: 'True?', maxMarks: 1 },
        { type: 'short_answer', prompt: 'Why?' },
      ],
    });
    const error = expectError(await teacher.post(`/api/assessments/${draft.id}/publish`).send({}), 400, 'NOT_PUBLISHABLE');
    assert.deepEqual(
      error.details.map((problem) => problem.path),
      ['closesAt', 'questions.0.options', 'questions.1.correctAnswer', 'questions.2.maxMarks'],
    );
    assert.equal((await teacher.get(`/api/assessments/${draft.id}`)).body.data.status, 'draft');

    const empty = await createDraft({ questions: [] });
    const emptyError = expectError(
      await teacher.post(`/api/assessments/${empty.id}/publish`).send({ closesAt: minutesFromNow(60) }),
      400,
      'NOT_PUBLISHABLE',
    );
    assert.deepEqual(emptyError.details.map((problem) => problem.path), ['questions']);
  });

  test('a published test follows its schedule and cannot be published twice', async () => {
    const upcoming = await createPublished({ opensIn: 60, closesIn: 120 });
    assert.equal(upcoming.status, 'published');
    assert.equal(upcoming.availability, 'upcoming');
    assert.ok(upcoming.publishedAt);
    assert.ok(await db('audit_logs').where({ event_type: 'ASSESSMENT_PUBLISHED' }).first());
    expectError(await teacher.post(`/api/assessments/${upcoming.id}/publish`).send({}), 409, 'ALREADY_PUBLISHED');

    const open = await createPublished();
    assert.equal(open.availability, 'open');
  });

  test('without an opening date the test opens when it is published', async () => {
    const draft = await createDraft();
    const res = await teacher.post(`/api/assessments/${draft.id}/publish`).send({ closesAt: minutesFromNow(60) });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.availability, 'open');
    assert.ok(Math.abs(new Date(res.body.data.opensAt).getTime() - Date.now()) < 60_000);
  });

  test('the time limit must fit inside the availability window', async () => {
    const draft = await createDraft({ timeLimitMinutes: 120 });
    const error = expectError(
      await teacher.post(`/api/assessments/${draft.id}/publish`).send({ closesAt: minutesFromNow(60) }),
      400,
      'NOT_PUBLISHABLE',
    );
    assert.deepEqual(error.details.map((problem) => problem.path), ['timeLimitMinutes']);
  });

  test('questions and the opening date are locked once the test has opened', async () => {
    const open = await createPublished();
    const questions = [{ type: 'short_answer', prompt: 'New?', maxMarks: 1 }];
    expectError(await teacher.patch(`/api/assessments/${open.id}`).send({ questions }), 409, 'ASSESSMENT_OPENED');
    expectError(
      await teacher.patch(`/api/assessments/${open.id}`).send({ opensAt: minutesFromNow(10) }),
      409,
      'ASSESSMENT_OPENED',
    );

    const extended = await teacher
      .patch(`/api/assessments/${open.id}`)
      .send({ title: 'Algebra quiz (extended)', closesAt: minutesFromNow(240) });
    assert.equal(extended.status, 200);
    assert.equal(extended.body.data.title, 'Algebra quiz (extended)');

    // A published test must stay publishable; the failed edit is rolled back.
    expectError(
      await teacher.patch(`/api/assessments/${open.id}`).send({ closesAt: minutesFromNow(-1) }),
      400,
      'NOT_PUBLISHABLE',
    );
    const after = (await teacher.get(`/api/assessments/${open.id}`)).body.data;
    assert.equal(after.closesAt, extended.body.data.closesAt);

    const upcoming = await createPublished({ opensIn: 60, closesIn: 120 });
    const res = await teacher.patch(`/api/assessments/${upcoming.id}`).send({ questions });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.questionCount, 1);
  });

  test('closing ends a test early and makes it read-only', async () => {
    const draft = await createDraft();
    expectError(await teacher.post(`/api/assessments/${draft.id}/close`), 409, 'NOT_PUBLISHED');

    const open = await createPublished();
    const res = await teacher.post(`/api/assessments/${open.id}/close`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'closed');
    assert.equal(res.body.data.availability, 'closed');
    assert.ok(res.body.data.closedAt);
    assert.ok(await db('audit_logs').where({ event_type: 'ASSESSMENT_CLOSED' }).first());

    expectError(await teacher.post(`/api/assessments/${open.id}/close`), 409, 'ALREADY_CLOSED');
    expectError(await teacher.patch(`/api/assessments/${open.id}`).send({ title: 'X' }), 409, 'ASSESSMENT_CLOSED');
  });
});

describe('who can see tests', () => {
  test('class teachers and campus administrators see a class\'s tests; other campuses do not', async () => {
    const draft = await createDraft();
    await createPublished();
    const classUrl = `/api/classes/${world.classes.diamondMath.id}/assessments`;

    assert.equal((await teacher.get(classUrl)).body.data.length, 2);
    assert.equal((await teacher.get(`${classUrl}?status=draft`)).body.data.length, 1);
    const diamondAdmin = await signIn(world.users.diamondAdmin);
    assert.equal((await diamondAdmin.get(classUrl)).body.data.length, 2);
    assert.equal((await diamondAdmin.get(`/api/assessments/${draft.id}`)).status, 200);

    for (const outsider of [world.users.craneAdmin, world.users.craneTeacher, world.users.diamondTeacher2]) {
      const agent = await signIn(outsider);
      expectError(await agent.get(`/api/assessments/${draft.id}`), 404, 'NOT_FOUND');
      expectError(await agent.get(classUrl), 404, 'NOT_FOUND');
    }
    for (const otherTeacher of [world.users.craneTeacher, world.users.diamondTeacher2]) {
      const agent = await signIn(otherTeacher);
      expectError(await agent.patch(`/api/assessments/${draft.id}`).send({ title: 'X' }), 404, 'NOT_FOUND');
    }
  });

  test('students see published tests of their classes, never questions or answers', async () => {
    await createDraft();
    const open = await createPublished();
    await createPublished({ opensIn: 60, closesIn: 120 });

    const student = await signIn(world.users.diamondStudent);
    const res = await student.get('/api/me/assessments');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.map((item) => item.availability).sort(), ['open', 'upcoming']);
    for (const item of res.body.data) {
      assert.equal(item.questions, undefined);
      assert.equal(item.status, undefined);
      assert.equal(item.questionCount, 3);
    }
    assert.doesNotMatch(JSON.stringify(res.body), /correct/);

    const openOnly = await student.get('/api/me/assessments?availability=open');
    assert.deepEqual(openOnly.body.data.map((item) => item.id), [open.id]);
    expectError(await student.get(`/api/assessments/${open.id}`), 403, 'FORBIDDEN');

    for (const outsider of [world.users.craneStudent, world.users.diamondStudent3]) {
      const agent = await signIn(outsider);
      assert.deepEqual((await agent.get('/api/me/assessments')).body.data, []);
    }
  });

  test('a withdrawn student no longer sees the class\'s tests', async () => {
    await createPublished();
    const student = await signIn(world.users.diamondStudent);
    assert.equal((await student.get('/api/me/assessments')).body.data.length, 1);

    const admin = await signIn(world.users.diamondAdmin);
    const withdraw = await admin
      .patch(`/api/enrollments/${world.enrollments.diamondStudentInDiamondMath}`)
      .send({ status: 'withdrawn' });
    assert.equal(withdraw.status, 200);
    assert.deepEqual((await student.get('/api/me/assessments')).body.data, []);
  });
});
