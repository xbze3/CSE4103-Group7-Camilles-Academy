import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
});

after(teardown);

function newClass(overrides = {}) {
  return {
    campusId: world.campus.DIA,
    teacherId: world.users.diamondTeacher2.id,
    code: 'dia-f4-eng',
    name: 'Form 4 English A',
    subject: 'English',
    academicPeriod: world.period,
    ...overrides,
  };
}

describe('subject classes (REQ-25 to REQ-30)', () => {
  test('creates a class on the admin\'s campus with campus and teacher details', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.post('/api/classes').send(newClass());
    assert.equal(res.status, 201);
    assert.equal(res.body.data.code, 'DIA-F4-ENG');
    assert.deepEqual(res.body.data.campus, { id: world.campus.DIA, code: 'DIA', name: 'Diamond' });
    assert.equal(res.body.data.teacher.id, world.users.diamondTeacher2.id);
    assert.equal(res.body.data.status, 'active');
    assert.ok(await db('audit_logs').where({ event_type: 'CLASS_CREATED' }).first());
  });

  test('a class code is unique within an academic period', async () => {
    const admin = await signIn(world.users.academyAdmin);
    assert.equal((await admin.post('/api/classes').send(newClass())).status, 201);
    expectError(await admin.post('/api/classes').send(newClass()), 409, 'CLASS_CODE_TAKEN');
    const nextYear = await admin.post('/api/classes').send(newClass({ academicPeriod: '2027-2028 Term 1' }));
    assert.equal(nextYear.status, 201);
  });

  test('the teacher must be an active teacher authorised for the class campus', async () => {
    const admin = await signIn(world.users.academyAdmin);
    for (const teacherId of [world.users.craneTeacher.id, world.users.diamondStudent.id, 999999]) {
      expectError(await admin.post('/api/classes').send(newClass({ teacherId })), 400, 'INVALID_TEACHER');
    }
    await db('users').where({ id: world.users.diamondTeacher2.id }).update({ status: 'inactive' });
    expectError(await admin.post('/api/classes').send(newClass()), 400, 'INVALID_TEACHER');

    // An explicit campus grant makes a Crane teacher eligible for a Diamond class.
    const grant = await admin
      .post(`/api/users/${world.users.craneTeacher.id}/campus-access`)
      .send({ campusId: world.campus.DIA, accessRole: 'teacher' });
    assert.equal(grant.status, 201);
    const res = await admin.post('/api/classes').send(newClass({ teacherId: world.users.craneTeacher.id }));
    assert.equal(res.status, 201);
  });

  test('campus administrators cannot create classes on other campuses', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.post('/api/classes').send(newClass({ campusId: world.campus.CRA, teacherId: world.users.craneTeacher.id }));
    expectError(res, 403, 'CAMPUS_OUT_OF_SCOPE');
  });

  test('edits are audited and re-validated', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin
      .patch(`/api/classes/${world.classes.diamondMath.id}`)
      .send({ name: 'Form 4 Mathematics (Advanced)', teacherId: world.users.diamondTeacher2.id });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.teacher.id, world.users.diamondTeacher2.id);
    const audit = await db('audit_logs').where({ event_type: 'CLASS_UPDATED' }).first();
    assert.equal(audit.old_value.teacherId, world.users.diamondTeacher.id);
    assert.equal(audit.new_value.teacherId, world.users.diamondTeacher2.id);

    const bad = await admin.patch(`/api/classes/${world.classes.diamondMath.id}`).send({ teacherId: world.users.craneTeacher.id });
    expectError(bad, 400, 'INVALID_TEACHER');
  });

  test('archived classes are read-only but keep their enrolments', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const archived = await admin.post(`/api/classes/${world.classes.diamondMath.id}/archive`);
    assert.equal(archived.status, 200);
    assert.equal(archived.body.data.status, 'archived');
    assert.ok(archived.body.data.archivedAt);

    expectError(await admin.patch(`/api/classes/${world.classes.diamondMath.id}`).send({ name: 'X' }), 409, 'CLASS_ARCHIVED');
    expectError(await admin.post(`/api/classes/${world.classes.diamondMath.id}/archive`), 409, 'CLASS_ARCHIVED');
    const enroll = await admin
      .post('/api/enrollments')
      .send({ classId: world.classes.diamondMath.id, studentIds: [world.users.diamondStudent3.id] });
    expectError(enroll, 409, 'CLASS_ARCHIVED');
    const withdraw = await admin
      .patch(`/api/enrollments/${world.enrollments.diamondStudentInDiamondMath}`)
      .send({ status: 'withdrawn' });
    expectError(withdraw, 409, 'CLASS_ARCHIVED');

    const roster = await admin.get(`/api/classes/${world.classes.diamondMath.id}/students`);
    assert.equal(roster.body.data.length, 2);
  });

  test('lists classes with filters and enrolment counts', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const res = await admin.get(`/api/classes?campusId=${world.campus.DIA}&status=active`);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((cls) => [cls.code, cls.activeEnrollments]),
      [['DIA-MATH', 2]],
    );
    const search = await admin.get('/api/classes?q=cra-');
    assert.deepEqual(
      search.body.data.map((cls) => cls.code),
      ['CRA-MATH'],
    );
  });
});

describe('enrolment (REQ-31 to REQ-36)', () => {
  test('bulk enrolment skips students who are already enrolled', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.post('/api/enrollments').send({
      classId: world.classes.diamondMath.id,
      studentIds: [world.users.diamondStudent.id, world.users.diamondStudent3.id, world.users.diamondStudent3.id],
    });
    assert.equal(res.status, 201);
    assert.deepEqual(
      res.body.data.enrolled.map((entry) => entry.studentId),
      [world.users.diamondStudent3.id],
    );
    assert.deepEqual(res.body.data.skipped, [{ studentId: world.users.diamondStudent.id, reason: 'ALREADY_ENROLLED' }]);

    const again = await admin
      .post('/api/enrollments')
      .send({ classId: world.classes.diamondMath.id, studentIds: [world.users.diamondStudent3.id] });
    assert.equal(again.status, 200);
    assert.equal(again.body.data.enrolled.length, 0);
    assert.ok(await db('audit_logs').where({ event_type: 'ENROLLMENTS_CREATED' }).first());
  });

  test('rejects the whole request when any student is invalid, enrolling nobody', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const res = await academy.post('/api/enrollments').send({
      classId: world.classes.diamondMath.id,
      studentIds: [world.users.diamondStudent3.id, world.users.craneStudent.id, world.users.diamondTeacher.id, 999999],
    });
    const error = expectError(res, 400, 'INVALID_STUDENTS');
    assert.deepEqual(error.details, [
      { studentId: world.users.craneStudent.id, reason: 'CAMPUS_MISMATCH' },
      { studentId: world.users.diamondTeacher.id, reason: 'NOT_A_STUDENT' },
      { studentId: 999999, reason: 'NOT_FOUND' },
    ]);
    const rows = await db('enrollments').where({ student_id: world.users.diamondStudent3.id });
    assert.equal(rows.length, 0);
  });

  test('inactive students cannot be enrolled', async () => {
    await db('users').where({ id: world.users.diamondStudent3.id }).update({ status: 'inactive' });
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin
      .post('/api/enrollments')
      .send({ classId: world.classes.diamondMath.id, studentIds: [world.users.diamondStudent3.id] });
    assert.deepEqual(expectError(res, 400, 'INVALID_STUDENTS').details, [
      { studentId: world.users.diamondStudent3.id, reason: 'INACTIVE_ACCOUNT' },
    ]);
  });

  test('a student granted campus access can join that campus\'s classes', async () => {
    const academy = await signIn(world.users.academyAdmin);
    await academy
      .post(`/api/users/${world.users.craneStudent.id}/campus-access`)
      .send({ campusId: world.campus.DIA, accessRole: 'student' });
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin
      .post('/api/enrollments')
      .send({ classId: world.classes.diamondMath.id, studentIds: [world.users.craneStudent.id] });
    assert.equal(res.status, 201);
  });

  test('the database itself prevents duplicate active enrolments', async () => {
    await assert.rejects(
      db('enrollments').insert({ student_id: world.users.diamondStudent.id, class_id: world.classes.diamondMath.id }),
      (error) => error.code === 'ER_DUP_ENTRY',
    );
    // A withdrawn row does not count, so history is kept alongside one active row.
    await db('enrollments').where({ id: world.enrollments.diamondStudentInDiamondMath }).update({ status: 'withdrawn' });
    await db('enrollments').insert({ student_id: world.users.diamondStudent.id, class_id: world.classes.diamondMath.id });
  });

  test('concurrent bulk requests still leave exactly one active enrolment', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const body = { classId: world.classes.diamondMath.id, studentIds: [world.users.diamondStudent3.id] };
    const responses = await Promise.all(Array.from({ length: 5 }, () => admin.post('/api/enrollments').send(body)));
    const enrolled = responses.reduce((sum, res) => sum + res.body.data.enrolled.length, 0);
    assert.equal(enrolled, 1);
    const rows = await db('enrollments').where({ student_id: world.users.diamondStudent3.id, status: 'active' });
    assert.equal(rows.length, 1);
  });

  test('withdrawal removes class access at once; reactivation restores it', async () => {
    const student = await signIn(world.users.diamondStudent);
    const admin = await signIn(world.users.diamondAdmin);
    assert.equal((await student.get(`/api/classes/${world.classes.diamondMath.id}`)).status, 200);

    const withdraw = await admin
      .patch(`/api/enrollments/${world.enrollments.diamondStudentInDiamondMath}`)
      .send({ status: 'withdrawn' });
    assert.equal(withdraw.status, 200);
    assert.equal(withdraw.body.data.status, 'withdrawn');
    assert.ok(withdraw.body.data.withdrawnAt);

    expectError(await student.get(`/api/classes/${world.classes.diamondMath.id}`), 404, 'NOT_FOUND');
    assert.deepEqual((await student.get('/api/me/classes')).body.data, []);
    const roster = await admin.get(`/api/classes/${world.classes.diamondMath.id}/students`);
    assert.ok(roster.body.data.every((entry) => entry.studentId !== world.users.diamondStudent.id));
    const withdrawnRoster = await admin.get(`/api/classes/${world.classes.diamondMath.id}/students?status=withdrawn`);
    assert.equal(withdrawnRoster.body.data.length, 1);

    const reactivate = await admin
      .patch(`/api/enrollments/${world.enrollments.diamondStudentInDiamondMath}`)
      .send({ status: 'active' });
    assert.equal(reactivate.status, 200);
    assert.equal((await student.get(`/api/classes/${world.classes.diamondMath.id}`)).status, 200);
    const audit = await db('audit_logs').where({ event_type: 'ENROLLMENT_UPDATED' }).orderBy('id');
    assert.deepEqual(
      audit.map((entry) => entry.new_value.status),
      ['withdrawn', 'active'],
    );
  });

  test('reactivating conflicts with a newer active enrolment', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    await admin.patch(`/api/enrollments/${world.enrollments.diamondStudentInDiamondMath}`).send({ status: 'withdrawn' });
    await admin
      .post('/api/enrollments')
      .send({ classId: world.classes.diamondMath.id, studentIds: [world.users.diamondStudent.id] });
    const res = await admin
      .patch(`/api/enrollments/${world.enrollments.diamondStudentInDiamondMath}`)
      .send({ status: 'active' });
    expectError(res, 409, 'ALREADY_ENROLLED');
  });

  test('lists enrolments with filters', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.get(`/api/enrollments?studentId=${world.users.diamondStudent.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.total, 1);
    assert.equal(res.body.data[0].class.code, 'DIA-MATH');
    assert.equal(res.body.data[0].student.userCode, world.users.diamondStudent.userCode);
  });

  test('filters enrolments by campus and academic period (REQ-22, REQ-32)', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const otherPeriod = await academy.post('/api/classes').send(newClass({ academicPeriod: '2025-2026 Term 3' }));
    assert.equal(otherPeriod.status, 201);
    await academy.post('/api/enrollments').send({ classId: otherPeriod.body.data.id, studentIds: [world.users.diamondStudent3.id] });

    const all = await academy.get('/api/enrollments');
    assert.equal(all.body.meta.total, 4);
    const crane = await academy.get(`/api/enrollments?campusId=${world.campus.CRA}`);
    assert.deepEqual(
      crane.body.data.map((row) => row.studentId),
      [world.users.craneStudent.id],
    );
    const diamondThisPeriod = await academy.get(
      `/api/enrollments?campusId=${world.campus.DIA}&academicPeriod=${encodeURIComponent(world.period)}`,
    );
    assert.equal(diamondThisPeriod.body.meta.total, 2);
    assert.ok(diamondThisPeriod.body.data.every((row) => row.class.academicPeriod === world.period));
    const lastYear = await academy.get(`/api/enrollments?academicPeriod=${encodeURIComponent('2025-2026 Term 3')}`);
    assert.deepEqual(
      lastYear.body.data.map((row) => row.studentId),
      [world.users.diamondStudent3.id],
    );

    // A campus filter never widens a campus administrator's scope.
    const diamond = await signIn(world.users.diamondAdmin);
    const outside = await diamond.get(`/api/enrollments?campusId=${world.campus.CRA}`);
    assert.equal(outside.body.meta.total, 0);
  });
});

describe('my classes and rosters (REQ-28, REQ-34)', () => {
  test('teachers see the classes they teach; students see the classes they are enrolled in', async () => {
    const teacher = await signIn(world.users.diamondTeacher);
    const taught = await teacher.get('/api/me/classes');
    assert.deepEqual(
      taught.body.data.map((cls) => [cls.code, cls.activeEnrollments]),
      [['DIA-MATH', 2]],
    );

    const student = await signIn(world.users.diamondStudent);
    const enrolled = await student.get('/api/me/classes');
    assert.deepEqual(
      enrolled.body.data.map((cls) => cls.code),
      ['DIA-MATH'],
    );
    assert.equal(enrolled.body.data[0].activeEnrollments, undefined);
  });

  test('archived classes appear only when asked for', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    await admin.post(`/api/classes/${world.classes.diamondMath.id}/archive`);
    const student = await signIn(world.users.diamondStudent);
    assert.deepEqual((await student.get('/api/me/classes')).body.data, []);
    const archived = await student.get('/api/me/classes?status=archived');
    assert.equal(archived.body.data.length, 1);
  });

  test('only the assigned teacher (and campus admins) can read a class roster', async () => {
    const teacher = await signIn(world.users.diamondTeacher);
    const roster = await teacher.get(`/api/classes/${world.classes.diamondMath.id}/students`);
    assert.equal(roster.status, 200);
    assert.deepEqual(
      roster.body.data.map((entry) => entry.student.userCode).sort(),
      [world.users.diamondStudent.userCode, world.users.diamondStudent2.userCode].sort(),
    );

    const otherTeacher = await signIn(world.users.diamondTeacher2);
    expectError(await otherTeacher.get(`/api/classes/${world.classes.diamondMath.id}/students`), 404, 'NOT_FOUND');
    const student = await signIn(world.users.diamondStudent);
    expectError(await student.get(`/api/classes/${world.classes.diamondMath.id}/students`), 403, 'FORBIDDEN');
  });

  test('a cross-campus teacher only reaches another campus\'s class while authorised', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const grant = await academy
      .post(`/api/users/${world.users.diamondTeacher2.id}/campus-access`)
      .send({ campusId: world.campus.CRA, accessRole: 'teacher' });
    const created = await academy.post('/api/classes').send(
      newClass({ campusId: world.campus.CRA, code: 'CRA-PHYS', teacherId: world.users.diamondTeacher2.id }),
    );
    assert.equal(created.status, 201);

    const teacher = await signIn(world.users.diamondTeacher2);
    assert.equal((await teacher.get(`/api/classes/${created.body.data.id}/students`)).status, 200);

    await academy.delete(`/api/users/${world.users.diamondTeacher2.id}/campus-access/${grant.body.data.id}`);
    expectError(await teacher.get(`/api/classes/${created.body.data.id}/students`), 404, 'NOT_FOUND');
    assert.deepEqual((await teacher.get('/api/me/classes')).body.data, []);
  });
});
