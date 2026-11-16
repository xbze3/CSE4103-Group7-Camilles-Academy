/**
 * Four-campus isolation (Design Spec 2.4 and 6.1): a campus administrator, teacher, student
 * or parent must not reach another campus's private records by changing an identifier.
 * Out-of-scope records answer exactly like records that do not exist, and are audited.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;
let diamondAdmin;

before(async () => {
  await resetDatabase();
  world = await buildWorld();
  diamondAdmin = await signIn(world.users.diamondAdmin);
});

after(teardown);

describe('a Diamond campus administrator probing Crane records by id', () => {
  const probes = [
    ['GET a Crane student', () => diamondAdmin.get(`/api/users/${world.users.craneStudent.id}`)],
    ['PATCH a Crane student', () => diamondAdmin.patch(`/api/users/${world.users.craneStudent.id}`).send({ name: 'Changed' })],
    ['reset a Crane password', () => diamondAdmin.post(`/api/users/${world.users.craneTeacher.id}/reset-password`).send({})],
    ['list Crane campus access', () => diamondAdmin.get(`/api/users/${world.users.craneTeacher.id}/campus-access`)],
    ['GET a Crane class', () => diamondAdmin.get(`/api/classes/${world.classes.craneMath.id}`)],
    ['PATCH a Crane class', () => diamondAdmin.patch(`/api/classes/${world.classes.craneMath.id}`).send({ name: 'Changed' })],
    ['archive a Crane class', () => diamondAdmin.post(`/api/classes/${world.classes.craneMath.id}/archive`)],
    ['read a Crane roster', () => diamondAdmin.get(`/api/classes/${world.classes.craneMath.id}/students`)],
    ['GET a Crane enrolment', () => diamondAdmin.get(`/api/enrollments/${world.enrollments.craneStudentInCraneMath}`)],
    [
      'withdraw a Crane enrolment',
      () => diamondAdmin.patch(`/api/enrollments/${world.enrollments.craneStudentInCraneMath}`).send({ status: 'withdrawn' }),
    ],
    [
      'enrol into a Crane class',
      () => diamondAdmin.post('/api/enrollments').send({ classId: world.classes.craneMath.id, studentIds: [world.users.diamondStudent3.id] }),
    ],
    ['read the Crane campus overview', () => diamondAdmin.get(`/api/campuses/${world.campus.CRA}/overview`)],
    [
      'remove a Crane guardian link',
      () => diamondAdmin.patch(`/api/parent-links/${world.links.craneParentLink}`).send({ status: 'removed' }),
    ],
  ];

  for (const [name, probe] of probes) {
    test(`cannot ${name}`, async () => {
      const before = await db('audit_logs').where({ event_type: 'ACCESS_DENIED' }).count({ n: '*' }).first();
      expectError(await probe(), 404, 'NOT_FOUND');
      const after = await db('audit_logs').where({ event_type: 'ACCESS_DENIED' }).count({ n: '*' }).first();
      assert.equal(Number(after.n), Number(before.n) + 1, 'denial is audited');
    });
  }

  test('an out-of-scope id is indistinguishable from a missing id', async () => {
    const outOfScope = await diamondAdmin.get(`/api/users/${world.users.craneStudent.id}`);
    const missing = await diamondAdmin.get('/api/users/999999');
    assert.equal(outOfScope.status, missing.status);
    assert.equal(outOfScope.body.error.code, missing.body.error.code);
    assert.equal(outOfScope.body.error.message, missing.body.error.message);
  });

  test('enrolling a Crane student into a Diamond class reports NOT_FOUND, not their campus', async () => {
    const res = await diamondAdmin
      .post('/api/enrollments')
      .send({ classId: world.classes.diamondMath.id, studentIds: [world.users.craneStudent.id] });
    assert.deepEqual(expectError(res, 400, 'INVALID_STUDENTS').details, [
      { studentId: world.users.craneStudent.id, reason: 'NOT_FOUND' },
    ]);
  });

  test('linking a Crane parent is refused', async () => {
    const res = await diamondAdmin
      .post('/api/parent-links')
      .send({ guardianId: world.users.craneParent.id, studentId: world.users.diamondStudent3.id });
    expectError(res, 400, 'INVALID_GUARDIAN_LINK');
  });

  test('list endpoints never include Crane rows, even when filtered to Crane', async () => {
    const lists = [
      ['/api/users?pageSize=100', (row) => row.campusId],
      [`/api/users?campusId=${world.campus.CRA}`, (row) => row.campusId],
      ['/api/classes?pageSize=100', (row) => row.campus.id],
      [`/api/classes?campusId=${world.campus.CRA}`, (row) => row.campus.id],
      ['/api/enrollments?pageSize=100', (row) => row.class.campusId],
      [`/api/enrollments?classId=${world.classes.craneMath.id}`, (row) => row.class.campusId],
      ['/api/parent-links?pageSize=100', (row) => row.student.campusId],
      ['/api/campuses', (row) => row.id],
      ['/api/admin/audit-logs?pageSize=100', (row) => row.campusId],
    ];
    for (const [url, campusOf] of lists) {
      const res = await diamondAdmin.get(url);
      assert.equal(res.status, 200, url);
      assert.ok(
        res.body.data.every((row) => campusOf(row) === world.campus.DIA),
        `${url} leaked another campus: ${JSON.stringify(res.body.data.map(campusOf))}`,
      );
    }
  });
});

describe('other roles probing records outside their scope', () => {
  test('a teacher cannot open a class they do not teach', async () => {
    const teacher = await signIn(world.users.diamondTeacher);
    expectError(await teacher.get(`/api/classes/${world.classes.craneMath.id}`), 404, 'NOT_FOUND');
    assert.equal((await teacher.get(`/api/classes/${world.classes.diamondMath.id}`)).status, 200);
  });

  test('a student cannot open a class they are not enrolled in', async () => {
    const student = await signIn(world.users.diamondStudent3);
    expectError(await student.get(`/api/classes/${world.classes.diamondMath.id}`), 404, 'NOT_FOUND');
    const crane = await signIn(world.users.craneStudent);
    expectError(await crane.get(`/api/classes/${world.classes.diamondMath.id}`), 404, 'NOT_FOUND');
  });

  test('a parent only sees their own verified links', async () => {
    const parent = await signIn(world.users.diamondParent);
    const res = await parent.get(`/api/parent-links?guardianId=${world.users.craneParent.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((link) => link.student.id),
      [world.users.diamondStudent.id],
    );
  });

  test('the academy-wide administrator reaches every campus', async () => {
    const academy = await signIn(world.users.academyAdmin);
    assert.equal((await academy.get(`/api/users/${world.users.craneStudent.id}`)).status, 200);
    assert.equal((await academy.get(`/api/classes/${world.classes.craneMath.id}/students`)).status, 200);
    assert.equal((await academy.get(`/api/campuses/${world.campus.CRA}/overview`)).status, 200);
  });
});
