import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { updateUser } from '../../src/modules/users/user.service.js';
import { USER_CODE_PATTERN } from '../../src/modules/users/userCode.js';
import { db, resetDatabase } from '../support/db.js';
import { anonymous, expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
});

after(teardown);

function newUser(overrides = {}) {
  return {
    name: 'Jordan Example',
    email: 'jordan.example@school.test',
    role: 'student',
    campusId: world.campus.DIA,
    ...overrides,
  };
}

describe('creating accounts (REQ-1 to REQ-4)', () => {
  test('issues a unique campus/role/year user code and a one-time temporary password', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.post('/api/users').send(newUser({ email: '  Jordan.Example@School.TEST ' }));

    assert.equal(res.status, 201);
    const { user, temporaryPassword } = res.body.data;
    const yy = String(new Date().getUTCFullYear() % 100).padStart(2, '0');
    // The world already holds three Diamond students, so this is the fourth.
    assert.equal(user.userCode, `DIA-STU-${yy}-0004`);
    assert.match(user.userCode, USER_CODE_PATTERN);
    assert.equal(user.email, 'jordan.example@school.test');
    assert.equal(user.mustChangePassword, true);
    assert.equal(typeof temporaryPassword, 'string');
    assert.ok(temporaryPassword.length >= 12);

    const audit = await db('audit_logs').where({ event_type: 'USER_CREATED' }).first();
    assert.equal(audit.actor_id, world.users.diamondAdmin.id);
    assert.equal(audit.new_value.userCode, user.userCode);
    assert.equal(audit.new_value.passwordHash, undefined);
  });

  test('concurrent creations never receive the same user code', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const responses = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        admin.post('/api/users').send(newUser({ email: `parallel${i}@school.test`, campusId: world.campus.LUS })),
      ),
    );
    const codes = responses.map((res) => {
      assert.equal(res.status, 201, JSON.stringify(res.body));
      return res.body.data.user.userCode;
    });
    assert.equal(new Set(codes).size, 12);
    const sequences = codes.map((code) => Number(code.split('-')[3])).sort((a, b) => a - b);
    assert.deepEqual(sequences, Array.from({ length: 12 }, (_, i) => i + 1));
  });

  test('rejects duplicate emails, unknown campuses and invalid input', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const dup = await admin.post('/api/users').send(newUser({ email: world.users.craneStudent.email.toUpperCase() }));
    expectError(dup, 409, 'EMAIL_TAKEN');

    const campus = await admin.post('/api/users').send(newUser({ campusId: 99 }));
    expectError(campus, 400, 'INVALID_CAMPUS');

    const invalid = await admin.post('/api/users').send({ name: '', email: 'nope', role: 'principal', campusId: 'x', isAdmin: true });
    const error = expectError(invalid, 400, 'VALIDATION_ERROR');
    const paths = error.details.map((detail) => detail.path);
    for (const field of ['name', 'email', 'role', 'campusId']) assert.ok(paths.includes(field), field);
    assert.ok(error.details.some((detail) => /isAdmin/.test(detail.message)));
  });

  test('campus administrators create accounts only on their own campus', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.post('/api/users').send(newUser({ campusId: world.campus.CRA }));
    expectError(res, 403, 'CAMPUS_OUT_OF_SCOPE');
  });

  test('only academy-wide administrators create administrator accounts', async () => {
    const campusAdmin = await signIn(world.users.diamondAdmin);
    expectError(await campusAdmin.post('/api/users').send(newUser({ role: 'admin' })), 403, 'FORBIDDEN');

    const academyAdmin = await signIn(world.users.academyAdmin);
    const res = await academyAdmin.post('/api/users').send(newUser({ role: 'admin', academyWide: true }));
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.academyWide, true);

    const notAdmin = await academyAdmin
      .post('/api/users')
      .send(newUser({ email: 'x@school.test', role: 'teacher', academyWide: true }));
    expectError(notAdmin, 400, 'INVALID_ACADEMY_WIDE');
  });
});

describe('listing and viewing accounts', () => {
  test('lists only accounts on the caller\'s campuses, with filters and pagination', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const all = await admin.get('/api/users?pageSize=100');
    assert.equal(all.status, 200);
    assert.ok(all.body.data.length > 0);
    assert.ok(all.body.data.every((user) => user.campusId === world.campus.DIA));
    assert.equal(all.body.meta.total, all.body.data.length);

    const students = await admin.get('/api/users?role=student&pageSize=2&page=2');
    assert.deepEqual(students.body.meta, { page: 2, pageSize: 2, total: 3, totalPages: 2 });
    assert.equal(students.body.data.length, 1);

    const search = await admin.get(`/api/users?q=${world.users.diamondTeacher.userCode}`);
    assert.deepEqual(
      search.body.data.map((user) => user.id),
      [world.users.diamondTeacher.id],
    );
  });

  test('academy-wide administrators see every campus', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const res = await admin.get('/api/users?pageSize=100');
    const campuses = new Set(res.body.data.map((user) => user.campusId));
    assert.ok(campuses.has(world.campus.DIA) && campuses.has(world.campus.CRA));
  });

  test('a user record never exposes the password hash', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.get(`/api/users/${world.users.diamondStudent.id}`);
    assert.equal(res.status, 200);
    assert.equal(JSON.stringify(res.body).includes('argon2'), false);
    assert.deepEqual(res.body.data.campusAccess, []);
  });
});

describe('updating and deactivating accounts (REQ-5, REQ-6)', () => {
  test('records role, campus, status and detail changes with old and new values', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const res = await admin
      .patch(`/api/users/${world.users.diamondStudent3.id}`)
      .send({ name: 'Renamed Student', campusId: world.campus.CRA, role: 'parent' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.role, 'parent');
    assert.equal(res.body.data.campusId, world.campus.CRA);

    const entries = await db('audit_logs')
      .where({ record_type: 'user', record_id: String(world.users.diamondStudent3.id) })
      .orderBy('id');
    const byType = Object.fromEntries(entries.map((entry) => [entry.event_type, entry]));
    assert.deepEqual(byType.USER_ROLE_CHANGED.old_value, { role: 'student' });
    assert.deepEqual(byType.USER_ROLE_CHANGED.new_value, { role: 'parent' });
    assert.deepEqual(byType.USER_CAMPUS_CHANGED.new_value, { campusId: world.campus.CRA });
    assert.deepEqual(byType.USER_UPDATED.new_value, { name: 'Renamed Student' });
  });

  test('deactivation blocks login but keeps the account and its enrolments', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.patch(`/api/users/${world.users.diamondStudent.id}`).send({ status: 'inactive' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'inactive');

    const login = await anonymous()
      .post('/api/auth/login')
      .send({ identifier: world.users.diamondStudent.email, password: 'Correct-Horse-9' });
    expectError(login, 401, 'INVALID_CREDENTIALS');
    const enrollment = await db('enrollments').where({ id: world.enrollments.diamondStudentInDiamondMath }).first();
    assert.equal(enrollment.status, 'active');
    assert.ok(await db('users').where({ id: world.users.diamondStudent.id }).first());
  });

  test('blocks role or campus changes that would orphan enrolments, classes or guardian links', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const student = await admin.patch(`/api/users/${world.users.diamondStudent2.id}`).send({ role: 'teacher' });
    const error = expectError(student, 409, 'USER_HAS_DEPENDENCIES');
    assert.equal(error.details.activeEnrollments, 1);

    const teacher = await admin.patch(`/api/users/${world.users.diamondTeacher.id}`).send({ campusId: world.campus.CRA });
    expectError(teacher, 409, 'USER_HAS_DEPENDENCIES');

    const parent = await admin.patch(`/api/users/${world.users.diamondParent.id}`).send({ role: 'student' });
    expectError(parent, 409, 'USER_HAS_DEPENDENCIES');
  });

  test('administrators cannot change their own role, campus or status', async () => {
    const admin = await signIn(world.users.academyAdmin);
    for (const change of [{ role: 'teacher' }, { status: 'inactive' }, { campusId: world.campus.CRA }, { academyWide: false }]) {
      const res = await admin.patch(`/api/users/${world.users.academyAdmin.id}`).send(change);
      expectError(res, 403, 'CANNOT_MODIFY_SELF');
    }
    const rename = await admin.patch(`/api/users/${world.users.academyAdmin.id}`).send({ name: 'Principal' });
    assert.equal(rename.status, 200);
  });

  test('campus administrators cannot edit or promote administrator accounts', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const promote = await admin.patch(`/api/users/${world.users.diamondTeacher2.id}`).send({ role: 'admin' });
    expectError(promote, 403, 'FORBIDDEN');
    const peer = await admin.patch(`/api/users/${world.users.academyAdmin.id}`).send({ name: 'Hijacked' });
    expectError(peer, 403, 'FORBIDDEN');
  });

  test('the last active academy-wide administrator cannot be removed', async () => {
    // Through the API an academy-wide actor always remains, so exercise the service rule
    // directly with a second academy admin whose own account was deactivated meanwhile.
    const [actorId] = await db('users').insert({
      user_code: 'DIA-ADM-26-9999',
      campus_id: world.campus.DIA,
      name: 'Second Principal',
      email: 'second@school.test',
      password_hash: 'x',
      role: 'admin',
      academy_wide: true,
      status: 'inactive',
    });
    const actor = { id: actorId, role: 'admin', academyWide: true, campusId: world.campus.DIA, campusAccess: [] };
    await assert.rejects(
      updateUser(actor, world.users.academyAdmin.id, { status: 'inactive' }, { ip: null }),
      (error) => error.code === 'LAST_ACADEMY_ADMIN',
    );
    await assert.rejects(
      updateUser(actor, world.users.academyAdmin.id, { academyWide: false }, { ip: null }),
      (error) => error.code === 'LAST_ACADEMY_ADMIN',
    );
  });

  test('rejects an email already used by another account', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.patch(`/api/users/${world.users.diamondStudent.id}`).send({ email: world.users.diamondTeacher.email });
    expectError(res, 409, 'EMAIL_TAKEN');
  });
});

describe('password resets', () => {
  test('sets a temporary password, forces a change and ends the user\'s sessions', async () => {
    const student = await signIn(world.users.diamondStudent);
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.post(`/api/users/${world.users.diamondStudent.id}/reset-password`).send({});
    assert.equal(res.status, 200);
    const { temporaryPassword } = res.body.data;

    expectError(await student.get('/api/auth/me'), 401, 'UNAUTHENTICATED');
    const again = await signIn(world.users.diamondStudent, temporaryPassword);
    expectError(await again.get('/api/me/classes'), 403, 'PASSWORD_CHANGE_REQUIRED');
    assert.ok(await db('audit_logs').where({ event_type: 'USER_PASSWORD_RESET' }).first());
  });
});

describe('cross-campus access grants', () => {
  test('academy-wide administrators grant and revoke campus access', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const grant = await admin
      .post(`/api/users/${world.users.diamondTeacher2.id}/campus-access`)
      .send({ campusId: world.campus.CRA, accessRole: 'teacher' });
    assert.equal(grant.status, 201);
    assert.equal(grant.body.data.status, 'active');

    const duplicate = await admin
      .post(`/api/users/${world.users.diamondTeacher2.id}/campus-access`)
      .send({ campusId: world.campus.CRA, accessRole: 'teacher' });
    expectError(duplicate, 409, 'ACCESS_EXISTS');

    const revoke = await admin.delete(`/api/users/${world.users.diamondTeacher2.id}/campus-access/${grant.body.data.id}`);
    assert.equal(revoke.status, 204);
    const list = await admin.get(`/api/users/${world.users.diamondTeacher2.id}/campus-access`);
    assert.equal(list.body.data[0].status, 'revoked');
    const events = await db('audit_logs').whereIn('event_type', ['CAMPUS_ACCESS_GRANTED', 'CAMPUS_ACCESS_REVOKED']);
    assert.equal(events.length, 2);
  });

  test('the access role must match the account role and differ from the primary campus', async () => {
    const admin = await signIn(world.users.academyAdmin);
    const mismatch = await admin
      .post(`/api/users/${world.users.diamondStudent.id}/campus-access`)
      .send({ campusId: world.campus.CRA, accessRole: 'teacher' });
    expectError(mismatch, 400, 'ACCESS_ROLE_MISMATCH');
    const primary = await admin
      .post(`/api/users/${world.users.diamondStudent.id}/campus-access`)
      .send({ campusId: world.campus.DIA, accessRole: 'student' });
    expectError(primary, 409, 'PRIMARY_CAMPUS');
  });

  test('campus administrators cannot grant campus access', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin
      .post(`/api/users/${world.users.diamondTeacher2.id}/campus-access`)
      .send({ campusId: world.campus.CRA, accessRole: 'teacher' });
    expectError(res, 403, 'FORBIDDEN');
  });

  test('a campus grant extends a campus administrator\'s scope', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const grant = await academy
      .post(`/api/users/${world.users.diamondAdmin.id}/campus-access`)
      .send({ campusId: world.campus.CRA, accessRole: 'admin' });
    assert.equal(grant.status, 201);

    const admin = await signIn(world.users.diamondAdmin);
    assert.equal((await admin.get(`/api/users/${world.users.craneStudent.id}`)).status, 200);
  });
});
