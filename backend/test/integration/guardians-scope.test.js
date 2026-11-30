import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { loadAuthUser } from '../../src/modules/auth/auth.service.js';
import { canAccessClass, canViewStudent } from '../../src/modules/access/scope.service.js';
import { requireClassAccess, requireStudentAccess } from '../../src/middleware/scope.js';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
});

after(teardown);

describe('guardian links (SRS 5.5, REQ-18)', () => {
  test('an administrator verifies a link; duplicates are refused', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin
      .post('/api/parent-links')
      .send({ guardianId: world.users.diamondParent.id, studentId: world.users.diamondStudent2.id });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, 'verified');
    assert.equal(res.body.data.verifiedBy, world.users.diamondAdmin.id);

    const duplicate = await admin
      .post('/api/parent-links')
      .send({ guardianId: world.users.diamondParent.id, studentId: world.users.diamondStudent2.id });
    expectError(duplicate, 409, 'LINK_EXISTS');
    assert.ok(await db('audit_logs').where({ event_type: 'GUARDIAN_LINK_CREATED' }).first());
  });

  test('only a parent account can be linked, and only to a student', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin
      .post('/api/parent-links')
      .send({ guardianId: world.users.diamondTeacher.id, studentId: world.users.diamondTeacher2.id });
    const error = expectError(res, 400, 'INVALID_GUARDIAN_LINK');
    assert.deepEqual(error.details.map((detail) => detail.path), ['guardianId', 'studentId']);
  });

  test('removing a link cuts the parent off immediately', async () => {
    const parentUser = await loadAuthUser(world.users.diamondParent.id);
    assert.equal(await canViewStudent(parentUser, world.users.diamondStudent.id), true);

    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.patch(`/api/parent-links/${world.links.diamondParentLink}`).send({ status: 'removed' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'removed');

    assert.equal(await canViewStudent(parentUser, world.users.diamondStudent.id), false);
    const parent = await signIn(world.users.diamondParent);
    assert.deepEqual((await parent.get('/api/parent-links')).body.data, []);
  });

  test('administrators can filter links by the student\'s campus (REQ-22)', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const all = await academy.get('/api/parent-links');
    assert.equal(all.body.meta.total, 2);
    const crane = await academy.get(`/api/parent-links?campusId=${world.campus.CRA}`);
    assert.deepEqual(
      crane.body.data.map((link) => link.id),
      [world.links.craneParentLink],
    );

    const diamond = await signIn(world.users.diamondAdmin);
    const outside = await diamond.get(`/api/parent-links?campusId=${world.campus.CRA}`);
    assert.equal(outside.body.meta.total, 0);
  });
});

describe('ScopeGuard building blocks used by other components', () => {
  test('canViewStudent follows role, campus, class and guardian rules', async () => {
    const as = (key) => loadAuthUser(world.users[key].id);
    const student = world.users.diamondStudent.id;
    const cases = [
      ['diamondStudent', true],
      ['diamondStudent2', false],
      ['diamondTeacher', true],
      ['diamondTeacher2', false],
      ['craneTeacher', false],
      ['diamondAdmin', true],
      ['craneAdmin', false],
      ['academyAdmin', true],
      ['diamondParent', true],
      ['craneParent', false],
    ];
    for (const [key, expected] of cases) {
      assert.equal(await canViewStudent(await as(key), student), expected, key);
    }
  });

  test('canAccessClass distinguishes manage, teach and view', async () => {
    const as = (key) => loadAuthUser(world.users[key].id);
    const classId = world.classes.diamondMath.id;
    const cases = [
      ['diamondAdmin', { manage: true, teach: true, view: true }],
      ['craneAdmin', { manage: false, teach: false, view: false }],
      ['diamondTeacher', { manage: false, teach: true, view: true }],
      ['diamondTeacher2', { manage: false, teach: false, view: false }],
      ['diamondStudent', { manage: false, teach: false, view: true }],
      ['diamondStudent3', { manage: false, teach: false, view: false }],
      ['diamondParent', { manage: false, teach: false, view: false }],
    ];
    for (const [key, expected] of cases) {
      const user = await as(key);
      for (const mode of ['manage', 'teach', 'view']) {
        assert.equal(await canAccessClass(user, classId, mode), expected[mode], `${key} ${mode}`);
      }
    }
  });
});

describe('scope middleware for teammates\' routes', () => {
  async function run(middleware, user, params) {
    const req = { user: await loadAuthUser(user.id), params };
    let nextCalled = false;
    await middleware(req, {}, () => {
      nextCalled = true;
    });
    return { req, nextCalled };
  }

  test('requireClassAccess attaches the authorised class or rejects as not found', async () => {
    const view = requireClassAccess('view', 'classId');
    const ok = await run(view, world.users.diamondStudent, { classId: String(world.classes.diamondMath.id) });
    assert.equal(ok.nextCalled, true);
    assert.equal(ok.req.scoped.class.id, world.classes.diamondMath.id);

    await assert.rejects(
      run(view, world.users.craneStudent, { classId: String(world.classes.diamondMath.id) }),
      (error) => error.status === 404,
    );
    await assert.rejects(
      run(requireClassAccess('teach', 'classId'), world.users.diamondStudent, { classId: String(world.classes.diamondMath.id) }),
      (error) => error.status === 404,
    );
  });

  test('requireStudentAccess lets linked parents through and stops others', async () => {
    const guard = requireStudentAccess('studentId');
    const ok = await run(guard, world.users.diamondParent, { studentId: String(world.users.diamondStudent.id) });
    assert.equal(ok.nextCalled, true);
    await assert.rejects(
      run(guard, world.users.craneParent, { studentId: String(world.users.diamondStudent.id) }),
      (error) => error.status === 404,
    );
  });
});
