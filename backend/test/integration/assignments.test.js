/**
 * Assignments, submissions and their marks (REQ-68 to REQ-76, REQ-84 to REQ-91).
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

const PDF = Buffer.from('%PDF-1.4\nwork\n%%EOF\n');
const hoursFromNow = (hours) => new Date(Date.now() + hours * 3_600_000).toISOString();

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
  classId = world.classes.diamondMath.id;
  teacher = await signIn(world.users.diamondTeacher);
  student = await signIn(world.users.diamondStudent);
});

after(teardown);

async function createAssignment(overrides = {}) {
  const res = await teacher.post(`/api/classes/${classId}/assignments`).send({
    title: 'Algebra problem set',
    instructions: 'Answer questions 1 to 10 on page 42.',
    dueAt: hoursFromNow(48),
    maxMarks: 20,
    allowLate: false,
    allowResubmission: false,
    status: 'published',
    ...overrides,
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

const submit = (agent, assignmentId, name = 'my-work.pdf') => agent.post(`/api/assignments/${assignmentId}/submissions`).attach('file', PDF, name);

/** Moves the deadline into the past. */
const pastDue = (assignmentId) => db('assignments').where({ id: assignmentId }).update({ due_at: new Date(Date.now() - 3_600_000) });

describe('setting assignments (REQ-68 to REQ-70)', () => {
  test('the class teacher creates and edits assignments; students see published ones only', async () => {
    const published = await createAssignment();
    assert.equal(published.maxMarks, 20);
    assert.equal(published.status, 'published');
    await createAssignment({ title: 'Draft task', status: 'draft' });

    assert.equal((await teacher.get(`/api/classes/${classId}/assignments`)).body.data.length, 2);
    const visible = (await student.get(`/api/classes/${classId}/assignments`)).body.data;
    assert.deepEqual(visible.map((item) => item.title), ['Algebra problem set']);

    const edited = await teacher.patch(`/api/classes/${classId}/assignments`).send({ id: published.id, allowLate: true });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.allowLate, true);
  });

  test('only the class teacher can set assignments', async () => {
    const other = await signIn(world.users.diamondTeacher2);
    const body = { title: 'x', instructions: 'y', dueAt: hoursFromNow(1), maxMarks: 5, allowLate: false, allowResubmission: false, status: 'draft' };
    expectError(await other.post(`/api/classes/${classId}/assignments`).send(body), 404, 'NOT_FOUND');
    expectError(await student.post(`/api/classes/${classId}/assignments`).send(body), 403, 'FORBIDDEN');
  });
});

describe('handing in work (REQ-71, REQ-72, REQ-75)', () => {
  test('an enrolled student uploads work; the upload is recorded', async () => {
    const assignment = await createAssignment();
    const res = await submit(student, assignment.id);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.fileName, 'my-work.pdf');
    assert.equal(res.body.data.late, false);
    assert.equal(res.body.data.version, 1);
    const event = await db('activity_events').where({ record_type: 'assignment_submission' }).first();
    assert.equal(event.category, 'assessment_participation');
  });

  test('late work is refused unless the teacher allows it, and is marked late when allowed', async () => {
    const strict = await createAssignment();
    await pastDue(strict.id);
    expectError(await submit(student, strict.id), 409, 'LATE_NOT_ALLOWED');

    const lenient = await createAssignment({ allowLate: true });
    await pastDue(lenient.id);
    const res = await submit(student, lenient.id);
    assert.equal(res.status, 201);
    assert.equal(res.body.data.late, true);
  });

  test('resubmission adds a version only when allowed, and never after marking', async () => {
    const once = await createAssignment();
    await submit(student, once.id);
    expectError(await submit(student, once.id), 409, 'ALREADY_SUBMITTED');

    const again = await createAssignment({ allowResubmission: true });
    await submit(student, again.id);
    const second = await submit(student, again.id, 'my-work-v2.pdf');
    assert.equal(second.body.data.version, 2);
    assert.equal((await db('assignment_submissions').where({ assignment_id: again.id })).length, 2, 'both versions kept');

    await teacher.put(`/api/submissions/${second.body.data.id}/grade`).send({ marks: 15 });
    expectError(await submit(student, again.id), 409, 'ALREADY_MARKED');
  });

  test('files must be an accepted type; students outside the class cannot submit', async () => {
    const assignment = await createAssignment();
    const program = await student.post(`/api/assignments/${assignment.id}/submissions`).attach('file', Buffer.from('MZ program'), 'work.exe');
    expectError(program, 400, 'UNSUPPORTED_FILE');
    expectError(await submit(await signIn(world.users.diamondStudent3), assignment.id), 404, 'NOT_FOUND');
    expectError(await submit(teacher, assignment.id), 403, 'FORBIDDEN');
  });
});

describe('seeing and downloading submissions (REQ-73, REQ-74, REQ-76)', () => {
  test('the teacher sees every latest submission; a student sees only their own', async () => {
    const assignment = await createAssignment({ allowResubmission: true });
    await submit(student, assignment.id);
    await submit(student, assignment.id, 'v2.pdf');
    await submit(await signIn(world.users.diamondStudent2), assignment.id);

    const all = (await teacher.get(`/api/assignments/${assignment.id}/submissions`)).body.data;
    assert.equal(all.length, 2, 'one row per student, latest version');
    assert.equal(all.find((item) => item.studentId === world.users.diamondStudent.id).fileName, 'v2.pdf');

    const own = (await student.get(`/api/assignments/${assignment.id}/submissions`)).body.data;
    assert.deepEqual(own.map((item) => item.studentId), [world.users.diamondStudent.id]);
  });

  test("students cannot download another student's work", async () => {
    const assignment = await createAssignment();
    const theirs = (await submit(await signIn(world.users.diamondStudent2), assignment.id)).body.data;
    expectError(await student.get(`/api/submissions/${theirs.id}/download`), 404, 'NOT_FOUND');
    const download = await teacher.get(`/api/submissions/${theirs.id}/download`);
    assert.equal(download.status, 200);
    assert.match(download.headers['content-disposition'], /my-work\.pdf/);
  });
});

describe('marking and releasing (REQ-84 to REQ-91)', () => {
  test('marks stay hidden until released, then reach the student, their parent and the gradebook', async () => {
    const assignment = await createAssignment();
    const work = (await submit(student, assignment.id)).body.data;

    const marked = await teacher.put(`/api/submissions/${work.id}/grade`).send({ marks: 16.5, feedback: 'Show your working in question 7.' });
    assert.equal(marked.status, 200, JSON.stringify(marked.body));
    assert.equal(marked.body.data.marks, 16.5);
    assert.equal(marked.body.data.released, false);

    const hidden = (await student.get(`/api/assignments/${assignment.id}/submissions`)).body.data[0];
    assert.equal(hidden.marks, null);
    assert.equal(hidden.feedback, null);
    assert.deepEqual((await student.get('/api/me/grades')).body.data, []);

    const released = await teacher.post(`/api/assignments/${assignment.id}/grades/release`);
    assert.deepEqual(released.body.data, { released: 1 });

    const visible = (await student.get(`/api/assignments/${assignment.id}/submissions`)).body.data[0];
    assert.equal(visible.marks, 16.5);
    assert.equal(visible.released, true);
    const mine = (await student.get('/api/me/grades')).body.data;
    assert.equal(mine[0].kind, 'assignment');
    assert.equal(mine[0].title, 'Algebra problem set');
    assert.equal(mine[0].percent, 82.5);

    const parent = await signIn(world.users.diamondParent);
    assert.equal((await parent.get(`/api/students/${world.users.diamondStudent.id}/results`)).body.data[0].marks, 16.5);

    const book = (await teacher.get(`/api/classes/${classId}/gradebook`)).body.data;
    const key = `assignment:${assignment.id}`;
    const cell = (userId) => book.rows.find((row) => row.student.id === userId).cells[key];
    assert.equal(cell(world.users.diamondStudent.id).status, 'published');
    assert.equal(cell(world.users.diamondStudent2.id).status, 'not_submitted');
  });

  test('changing a mark is recorded; marks above the maximum are refused', async () => {
    const assignment = await createAssignment();
    const work = (await submit(student, assignment.id)).body.data;
    expectError(await teacher.put(`/api/submissions/${work.id}/grade`).send({ marks: 21 }), 400, 'INVALID_MARKS');
    await teacher.put(`/api/submissions/${work.id}/grade`).send({ marks: 10 });
    await teacher.put(`/api/submissions/${work.id}/grade`).send({ marks: 12 });
    const history = await db('grade_history').first();
    assert.equal(Number(history.old_marks), 10);
    assert.equal(Number(history.new_marks), 12);
    assert.ok(await db('audit_logs').where({ event_type: 'GRADE_CHANGED' }).first());
  });

  test('work not handed in by the deadline shows as missing, not zero (REQ-99)', async () => {
    const assignment = await createAssignment();
    await pastDue(assignment.id);
    const book = (await teacher.get(`/api/classes/${classId}/gradebook`)).body.data;
    const cell = book.rows.find((row) => row.student.id === world.users.diamondStudent.id).cells[`assignment:${assignment.id}`];
    assert.equal(cell.status, 'missing');
    assert.equal(cell.marks, null);
  });
});
