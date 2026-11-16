import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { authorize } from '../../src/middleware/authorize.js';
import { PERMISSIONS, hasPermission } from '../../src/modules/access/permissions.js';
import {
  adminCampusIds,
  assertCanAdministerCampus,
  assertClassWritable,
  campusIdsFor,
  canAdministerCampus,
  isAcademyAdmin,
  scopeToAdminCampuses,
  teacherCanTeachOnCampus,
} from '../../src/modules/access/scope.service.js';

const DIA = 2;
const CRA = 3;

const academyAdmin = { id: 1, role: 'admin', academyWide: true, campusId: DIA, campusAccess: [] };
const campusAdmin = { id: 2, role: 'admin', academyWide: false, campusId: DIA, campusAccess: [] };
const teacher = {
  id: 3,
  role: 'teacher',
  academyWide: false,
  campusId: DIA,
  campusAccess: [
    { campusId: CRA, accessRole: 'teacher' },
    { campusId: 4, accessRole: 'student' },
  ],
};
const student = { id: 4, role: 'student', academyWide: false, campusId: DIA, campusAccess: [] };

describe('role permissions', () => {
  test('every permission names only known roles', () => {
    for (const [name, permission] of Object.entries(PERMISSIONS)) {
      assert.ok(permission.roles.length > 0, name);
      for (const role of permission.roles) assert.ok(['admin', 'teacher', 'student', 'parent'].includes(role), name);
    }
  });

  test('academy-wide permissions need a four-campus administrator', () => {
    assert.equal(hasPermission(academyAdmin, 'settings:manage'), true);
    assert.equal(hasPermission(campusAdmin, 'settings:manage'), false);
    assert.equal(hasPermission(campusAdmin, 'settings:read'), true);
    assert.equal(hasPermission({ ...teacher, academyWide: true }, 'admin:overview'), false);
  });

  test('unknown permissions and missing users are denied', () => {
    assert.equal(hasPermission(academyAdmin, 'nope:nothing'), false);
    assert.equal(hasPermission(undefined, 'users:read'), false);
  });

  test('authorize() refuses to build a guard for an unknown permission', () => {
    assert.throws(() => authorize('users:raed'), /Unknown permission/);
  });

  test('authorize() lets permitted roles through and rejects the rest with 403', () => {
    const guard = authorize('users:read');
    let passed = false;
    guard({ user: campusAdmin }, {}, () => {
      passed = true;
    });
    assert.equal(passed, true);
    assert.throws(
      () => guard({ user: student }, {}, () => {}),
      (error) => error.status === 403 && error.code === 'FORBIDDEN',
    );
  });
});

describe('campus scope', () => {
  test('academy-wide administrators manage every campus', () => {
    assert.equal(isAcademyAdmin(academyAdmin), true);
    assert.equal(adminCampusIds(academyAdmin), null);
    assert.equal(canAdministerCampus(academyAdmin, CRA), true);
  });

  test('campus administrators manage their own campus plus explicit admin grants', () => {
    assert.deepEqual(adminCampusIds(campusAdmin), [DIA]);
    assert.equal(canAdministerCampus(campusAdmin, CRA), false);
    const granted = { ...campusAdmin, campusAccess: [{ campusId: CRA, accessRole: 'admin' }] };
    assert.equal(canAdministerCampus(granted, CRA), true);
    assert.throws(() => assertCanAdministerCampus(campusAdmin, CRA), (error) => error.code === 'CAMPUS_OUT_OF_SCOPE');
  });

  test('non-administrators administer nothing', () => {
    assert.deepEqual(adminCampusIds(teacher), []);
    assert.equal(canAdministerCampus(teacher, DIA), false);
  });

  test('grants only count for the role they were issued for', () => {
    assert.deepEqual(campusIdsFor(teacher, 'teacher').sort(), [DIA, CRA]);
    assert.equal(teacherCanTeachOnCampus(teacher, CRA), true);
    assert.equal(teacherCanTeachOnCampus(teacher, 4), false);
  });

  test('scopeToAdminCampuses filters list queries in SQL', async () => {
    const { default: knex } = await import('knex');
    const sql = knex({ client: 'mysql2' });
    const scoped = scopeToAdminCampuses(sql('users'), campusAdmin, 'users.campus_id').toString();
    assert.equal(scoped, 'select * from `users` where `users`.`campus_id` in (2)');
    const unscoped = scopeToAdminCampuses(sql('users'), academyAdmin, 'users.campus_id').toString();
    assert.equal(unscoped, 'select * from `users`');
    const none = scopeToAdminCampuses(sql('users'), teacher, 'users.campus_id').toString();
    assert.equal(none, 'select * from `users` where 1 = 0');
    await sql.destroy();
  });

  test('archived classes are read-only', () => {
    assert.doesNotThrow(() => assertClassWritable({ status: 'active' }));
    assert.throws(() => assertClassWritable({ status: 'archived' }), (error) => error.code === 'CLASS_ARCHIVED');
  });
});
