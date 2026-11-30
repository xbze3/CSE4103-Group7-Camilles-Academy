import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { anonymous, expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
});

after(teardown);

describe('campuses (REQ-20 to REQ-24)', () => {
  test('the four campuses exist as reference data', async () => {
    const rows = await db('campuses').orderBy('id');
    assert.deepEqual(
      rows.map((row) => [row.code, row.name]),
      [
        ['SOE', 'Soesdyke'],
        ['DIA', 'Diamond'],
        ['CRA', 'Crane'],
        ['LUS', 'Lusignan'],
      ],
    );
  });

  test('campus administrators see only their campus; academy-wide administrators see all four', async () => {
    const campusAdmin = await signIn(world.users.diamondAdmin);
    const own = await campusAdmin.get('/api/campuses');
    assert.deepEqual(
      own.body.data.map((campus) => campus.code),
      ['DIA'],
    );
    assert.deepEqual(own.body.data[0].counts, {
      students: 3,
      teachers: 2,
      parents: 1,
      admins: 2,
      activeClasses: 1,
      archivedClasses: 0,
      activeEnrollments: 2,
    });

    const academy = await signIn(world.users.academyAdmin);
    const all = await academy.get('/api/campuses');
    assert.deepEqual(
      all.body.data.map((campus) => campus.code),
      ['SOE', 'DIA', 'CRA', 'LUS'],
    );
  });

  test('a campus overview lists its teachers and classes', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.get(`/api/campuses/${world.campus.DIA}/overview`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.campus.code, 'DIA');
    assert.deepEqual(
      res.body.data.teachers.map((teacher) => teacher.id).sort(),
      [world.users.diamondTeacher.id, world.users.diamondTeacher2.id].sort(),
    );
    assert.deepEqual(
      res.body.data.classes.map((cls) => [cls.code, cls.activeEnrollments]),
      [['DIA-MATH', 2]],
    );
  });

  test('the four-campus overview consolidates totals for academy-wide administrators', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const res = await academy.get('/api/admin/overview');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.campuses.length, 4);
    assert.equal(res.body.data.totals.students, 4);
    assert.equal(res.body.data.totals.activeClasses, 2);
    assert.equal(res.body.data.totals.activeEnrollments, 3);
    const soesdyke = res.body.data.campuses.find((campus) => campus.code === 'SOE');
    assert.equal(soesdyke.counts.students, 0);

    expectError(await (await signIn(world.users.diamondAdmin)).get('/api/admin/overview'), 403, 'FORBIDDEN');
  });
});

describe('system activity summary (REQ-148)', () => {
  test('summarises sign-ins, denied access, changes and live sessions for the period', async () => {
    await signIn(world.users.diamondStudent);
    const teacher = await signIn(world.users.diamondTeacher);
    await teacher.get('/api/users');
    await anonymous().post('/api/auth/login').send({ identifier: world.users.diamondStudent.email, password: 'wrong' });
    const admin = await signIn(world.users.diamondAdmin);
    await admin.patch(`/api/users/${world.users.diamondStudent3.id}`).send({ name: 'Renamed' });

    const res = await admin.get('/api/admin/activity');
    assert.equal(res.status, 200);
    const summary = res.body.data;
    assert.deepEqual(summary.signIns, { succeeded: 3, failed: 1, distinctUsers: 3 });
    assert.equal(summary.accessDenied, 1);
    assert.equal(summary.activeSessions, 3);
    assert.equal(summary.activeUsers, 3);
    assert.equal(summary.campusId, null);
    assert.deepEqual(
      summary.events.find((event) => event.eventType === 'USER_UPDATED'),
      { eventType: 'USER_UPDATED', count: 1 },
    );
    const days = (new Date(summary.to) - new Date(summary.from)) / 86_400_000;
    assert.equal(days, 7);

    // Revoked and idle sessions are not live.
    await db('sessions').where({ user_id: world.users.diamondStudent.id }).update({ revoked_at: db.fn.now(3) });
    await db('sessions')
      .where({ user_id: world.users.diamondTeacher.id })
      .update({ last_seen_at: db.raw('NOW(3) - INTERVAL 31 MINUTE') });
    const later = await admin.get('/api/admin/activity');
    assert.equal(later.body.data.activeSessions, 1);

    const future = await admin.get(`/api/admin/activity?from=${encodeURIComponent('2100-01-01T00:00:00Z')}`);
    assert.deepEqual(future.body.data.signIns, { succeeded: 0, failed: 0, distinctUsers: 0 });
    assert.deepEqual(future.body.data.events, []);
    expectError(await admin.get('/api/admin/activity?from=2026-02-01&to=2026-01-01'), 400, 'VALIDATION_ERROR');
  });

  test('campus administrators only see their campuses; academy-wide administrators can filter by campus', async () => {
    await signIn(world.users.craneStudent);
    await signIn(world.users.diamondStudent);

    const diamond = await signIn(world.users.diamondAdmin);
    const own = await diamond.get('/api/admin/activity');
    assert.equal(own.body.data.signIns.succeeded, 2);
    assert.equal(own.body.data.activeSessions, 2);
    expectError(await diamond.get(`/api/admin/activity?campusId=${world.campus.CRA}`), 403, 'CAMPUS_OUT_OF_SCOPE');

    const academy = await signIn(world.users.academyAdmin);
    const all = await academy.get('/api/admin/activity');
    assert.equal(all.body.data.signIns.succeeded, 4);
    const crane = await academy.get(`/api/admin/activity?campusId=${world.campus.CRA}`);
    assert.equal(crane.body.data.campusId, world.campus.CRA);
    assert.deepEqual(crane.body.data.signIns, { succeeded: 1, failed: 0, distinctUsers: 1 });
    assert.equal(crane.body.data.activeSessions, 1);
  });
});

describe('system settings (REQ-140)', () => {
  test('lists every setting with its value, default and allowed range', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.get('/api/admin/settings');
    assert.equal(res.status, 200);
    const timeout = res.body.data.find((setting) => setting.key === 'sessionTimeoutMinutes');
    assert.deepEqual(
      { value: timeout.value, default: timeout.default, min: timeout.min, max: timeout.max },
      { value: 30, default: 30, min: 5, max: 240 },
    );
  });

  test('rejects unknown settings and values outside their range', async () => {
    const academy = await signIn(world.users.academyAdmin);
    const res = await academy.put('/api/admin/settings').send({ sessionTimeoutMinutes: 1, colour: 3, uploadMaxSizeMb: 2.5 });
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    assert.deepEqual(error.details.map((detail) => detail.path).sort(), ['colour', 'sessionTimeoutMinutes', 'uploadMaxSizeMb']);
    assert.equal(await db('settings').count({ n: '*' }).first().then((row) => Number(row.n)), 0);
  });

  test('a new session timeout is audited and applies to live sessions', async () => {
    const student = await signIn(world.users.diamondStudent);
    const academy = await signIn(world.users.academyAdmin);
    const res = await academy.put('/api/admin/settings').send({ sessionTimeoutMinutes: 5 });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.find((setting) => setting.key === 'sessionTimeoutMinutes').value, 5);

    const audit = await db('audit_logs').where({ event_type: 'SETTINGS_UPDATED' }).first();
    assert.deepEqual(audit.old_value, { sessionTimeoutMinutes: 30 });
    assert.deepEqual(audit.new_value, { sessionTimeoutMinutes: 5 });

    await db('sessions')
      .where({ user_id: world.users.diamondStudent.id })
      .update({ last_seen_at: db.raw('NOW(3) - INTERVAL 6 MINUTE') });
    expectError(await student.get('/api/auth/me'), 401, 'SESSION_EXPIRED');
  });
});

describe('audit log (REQ-141 to REQ-144)', () => {
  test('filters by event type, actor and date, newest first, one page at a time', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    await admin.patch(`/api/users/${world.users.diamondStudent3.id}`).send({ name: 'Renamed' });
    await admin.patch(`/api/users/${world.users.diamondStudent3.id}`).send({ name: 'Renamed Again' });

    const res = await admin.get(`/api/admin/audit-logs?eventType=USER_UPDATED&actorId=${world.users.diamondAdmin.id}&pageSize=1`);
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.total, 2);
    assert.equal(res.body.data.length, 1);
    assert.deepEqual(res.body.data[0].newValue, { name: 'Renamed Again' });
    assert.equal(res.body.data[0].actor.userCode, world.users.diamondAdmin.userCode);

    const future = await admin.get(`/api/admin/audit-logs?from=${encodeURIComponent('2100-01-01T00:00:00Z')}`);
    assert.equal(future.body.meta.total, 0);
    const badRange = await admin.get('/api/admin/audit-logs?from=2026-02-01&to=2026-01-01');
    expectError(badRange, 400, 'VALIDATION_ERROR');
  });

  test('campus administrators only see entries for their campus', async () => {
    const crane = await signIn(world.users.craneAdmin);
    await crane.patch(`/api/users/${world.users.craneStudent.id}`).send({ name: 'Crane Rename' });
    const diamond = await signIn(world.users.diamondAdmin);
    const res = await diamond.get('/api/admin/audit-logs?pageSize=100');
    assert.ok(res.body.data.length > 0);
    assert.ok(res.body.data.every((entry) => entry.campusId === world.campus.DIA));

    const academy = await signIn(world.users.academyAdmin);
    const all = await academy.get('/api/admin/audit-logs?eventType=USER_UPDATED');
    assert.equal(all.body.meta.total, 1);
  });

  test('entries cannot be edited or deleted, even directly in the database', async () => {
    await signIn(world.users.diamondStudent);
    const entry = await db('audit_logs').first();
    await assert.rejects(
      db('audit_logs').where({ id: entry.id }).update({ event_type: 'TAMPERED' }),
      /audit_logs is append-only/,
    );
    await assert.rejects(db('audit_logs').where({ id: entry.id }).del(), /audit_logs is append-only/);
  });
});
