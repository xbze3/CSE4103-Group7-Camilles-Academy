import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { anonymous, expectError, signIn, teardown } from '../support/http.js';
import { PASSWORD, buildWorld } from '../support/world.js';

let world;

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
});

after(teardown);

async function latestAudit(eventType) {
  return db('audit_logs').where({ event_type: eventType }).orderBy('id', 'desc').first();
}

describe('login (REQ-7 to REQ-11)', () => {
  test('signs in by email, sets a secure session cookie and names the role dashboard', async () => {
    const res = await anonymous()
      .post('/api/auth/login')
      .send({ identifier: world.users.diamondTeacher.email, password: PASSWORD });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.role, 'teacher');
    assert.equal(res.body.data.dashboard, '/teacher');
    assert.equal(res.body.data.user.passwordHash, undefined);
    const cookie = res.headers['set-cookie'].find((value) => value.startsWith('dia_session='));
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Max-Age=1800/);
    assert.equal((await latestAudit('AUTH_LOGIN_SUCCEEDED')).actor_id, world.users.diamondTeacher.id);
  });

  test('signs in by user code, case-insensitively', async () => {
    const res = await anonymous()
      .post('/api/auth/login')
      .send({ identifier: world.users.diamondStudent.userCode.toLowerCase(), password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.dashboard, '/student');
  });

  test('gives the same generic error for a wrong password, unknown account and inactive account', async () => {
    await db('users').where({ id: world.users.craneStudent.id }).update({ status: 'inactive' });
    const attempts = [
      { identifier: world.users.diamondTeacher.email, password: 'wrong-password' },
      { identifier: 'nobody@school.test', password: PASSWORD },
      { identifier: world.users.craneStudent.email, password: PASSWORD },
    ];
    const bodies = [];
    for (const credentials of attempts) {
      const res = await anonymous().post('/api/auth/login').send(credentials);
      expectError(res, 401, 'INVALID_CREDENTIALS');
      assert.equal(res.headers['set-cookie'], undefined);
      bodies.push(res.body.error.message);
    }
    assert.equal(new Set(bodies).size, 1);
    const failures = await db('audit_logs').where({ event_type: 'AUTH_LOGIN_FAILED' }).orderBy('id');
    assert.deepEqual(
      failures.map((row) => row.new_value.reason),
      ['bad_password', 'unknown_account', 'inactive_account'],
    );
  });

  test('rejects malformed login input at the boundary', async () => {
    const res = await anonymous().post('/api/auth/login').send({ identifier: '', extra: true });
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    const paths = error.details.map((detail) => detail.path);
    assert.ok(paths.includes('identifier'));
    assert.ok(paths.includes('password'));
  });

  test('rejects a body that is not JSON with the standard error shape', async () => {
    const res = await anonymous()
      .post('/api/auth/login')
      .set('content-type', 'application/json')
      .send('{"identifier":');
    expectError(res, 400, 'INVALID_JSON');
  });

  test('stores passwords as Argon2id hashes', async () => {
    const row = await db('users').where({ id: world.users.diamondTeacher.id }).first('password_hash');
    assert.match(row.password_hash, /^\$argon2id\$v=19\$m=19456,p=1,t=2\$/);
  });
});

describe('sessions (REQ-9, REQ-12, REQ-13)', () => {
  test('protected endpoints require a session', async () => {
    expectError(await anonymous().get('/api/auth/me'), 401, 'UNAUTHENTICATED');
    expectError(await anonymous().get('/api/users'), 401, 'UNAUTHENTICATED');
  });

  test('rejects a forged session cookie', async () => {
    const res = await anonymous().get('/api/auth/me').set('Cookie', 'dia_session=eyJhbGciOiJIUzI1NiJ9.e30.forged');
    expectError(res, 401, 'UNAUTHENTICATED');
  });

  test('GET /api/auth/me returns the current user', async () => {
    const agent = await signIn(world.users.diamondParent);
    const res = await agent.get('/api/auth/me');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.id, world.users.diamondParent.id);
    assert.equal(res.body.data.dashboard, '/parent');
  });

  test('logout ends the session for good', async () => {
    const agent = await signIn(world.users.diamondStudent);
    const cookie = (await agent.get('/api/auth/me')).request.cookies;
    const logout = await agent.post('/api/auth/logout');
    assert.equal(logout.status, 204);
    expectError(await agent.get('/api/auth/me'), 401, 'UNAUTHENTICATED');
    // Replaying the old cookie does not work either.
    expectError(await anonymous().get('/api/auth/me').set('Cookie', cookie), 401, 'UNAUTHENTICATED');
    assert.ok(await latestAudit('AUTH_LOGOUT'));
  });

  test('an idle session expires after the configured timeout and is audited', async () => {
    const agent = await signIn(world.users.diamondStudent);
    await db('sessions')
      .where({ user_id: world.users.diamondStudent.id })
      .update({ last_seen_at: db.raw('NOW(3) - INTERVAL 31 MINUTE') });

    expectError(await agent.get('/api/auth/me'), 401, 'SESSION_EXPIRED');
    const session = await db('sessions').where({ user_id: world.users.diamondStudent.id }).first();
    assert.equal(session.revoked_reason, 'expired');
    assert.ok(await latestAudit('AUTH_SESSION_EXPIRED'));
  });

  test('activity renews the session', async () => {
    const agent = await signIn(world.users.diamondStudent);
    await db('sessions')
      .where({ user_id: world.users.diamondStudent.id })
      .update({ last_seen_at: db.raw('NOW(3) - INTERVAL 20 MINUTE') });

    const res = await agent.get('/api/auth/me');
    assert.equal(res.status, 200);
    assert.ok(res.headers['set-cookie'].some((value) => value.startsWith('dia_session=')));
    const session = await db('sessions').where({ user_id: world.users.diamondStudent.id }).first();
    assert.ok(Date.now() - new Date(session.last_seen_at).getTime() < 60_000);
  });

  test('deactivating an account ends its sessions immediately', async () => {
    const student = await signIn(world.users.diamondStudent);
    const admin = await signIn(world.users.diamondAdmin);
    const res = await admin.patch(`/api/users/${world.users.diamondStudent.id}`).send({ status: 'inactive' });
    assert.equal(res.status, 200);
    expectError(await student.get('/api/auth/me'), 401, 'UNAUTHENTICATED');
  });

  test('a role change applies to the very next request', async () => {
    const teacher = await signIn(world.users.diamondTeacher2);
    assert.equal((await teacher.get('/api/me/classes')).status, 200);
    await db('users').where({ id: world.users.diamondTeacher2.id }).update({ role: 'parent' });
    expectError(await teacher.get('/api/me/classes'), 403, 'FORBIDDEN');
  });
});

describe('password changes', () => {
  test('changing the password ends other sessions but keeps the current one', async () => {
    const laptop = await signIn(world.users.diamondTeacher);
    const phone = await signIn(world.users.diamondTeacher);

    const res = await laptop
      .post('/api/auth/change-password')
      .send({ currentPassword: PASSWORD, newPassword: 'A-brand-new-passphrase' });
    assert.equal(res.status, 200);

    assert.equal((await laptop.get('/api/auth/me')).status, 200);
    expectError(await phone.get('/api/auth/me'), 401, 'UNAUTHENTICATED');
    await signIn(world.users.diamondTeacher, 'A-brand-new-passphrase');
    expectError(
      await anonymous().post('/api/auth/login').send({ identifier: world.users.diamondTeacher.email, password: PASSWORD }),
      401,
      'INVALID_CREDENTIALS',
    );
    assert.ok(await latestAudit('AUTH_PASSWORD_CHANGED'));
  });

  test('requires the correct current password and a long enough new one', async () => {
    const agent = await signIn(world.users.diamondTeacher);
    const wrong = await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: 'not-it', newPassword: 'A-brand-new-passphrase' });
    expectError(wrong, 400, 'VALIDATION_ERROR');
    const short = await agent.post('/api/auth/change-password').send({ currentPassword: PASSWORD, newPassword: 'short' });
    expectError(short, 400, 'VALIDATION_ERROR');
    const same = await agent.post('/api/auth/change-password').send({ currentPassword: PASSWORD, newPassword: PASSWORD });
    expectError(same, 409, 'PASSWORD_UNCHANGED');
  });

  test('guessing the current password is throttled per account', async () => {
    const agent = await signIn(world.users.diamondStudent);
    const guess = () =>
      agent.post('/api/auth/change-password').send({ currentPassword: 'a-guess', newPassword: 'A-brand-new-passphrase' });
    for (let i = 0; i < 10; i += 1) {
      expectError(await guess(), 400, 'VALIDATION_ERROR');
    }
    const blocked = await guess();
    expectError(blocked, 429, 'RATE_LIMITED');
    assert.ok(blocked.headers.ratelimit);

    // Another account is not affected.
    const other = await signIn(world.users.diamondStudent2);
    const ok = await other
      .post('/api/auth/change-password')
      .send({ currentPassword: PASSWORD, newPassword: 'A-brand-new-passphrase' });
    assert.equal(ok.status, 200);
  });

  test('a temporary password must be changed before anything else', async () => {
    const admin = await signIn(world.users.diamondAdmin);
    const created = await admin.post('/api/users').send({
      name: 'New Teacher',
      email: 'new.teacher@school.test',
      role: 'teacher',
      campusId: world.campus.DIA,
    });
    assert.equal(created.status, 201);
    const { temporaryPassword } = created.body.data;

    const agent = await signIn({ email: 'new.teacher@school.test' }, temporaryPassword);
    const me = await agent.get('/api/auth/me');
    assert.equal(me.body.data.mustChangePassword, true);
    expectError(await agent.get('/api/me/classes'), 403, 'PASSWORD_CHANGE_REQUIRED');

    const changed = await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: temporaryPassword, newPassword: 'My-own-password-1' });
    assert.equal(changed.body.data.mustChangePassword, false);
    assert.equal((await agent.get('/api/me/classes')).status, 200);
  });
});

describe('request hardening', () => {
  test('rejects state-changing requests from untrusted browser origins', async () => {
    const res = await anonymous()
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ identifier: world.users.diamondTeacher.email, password: PASSWORD });
    expectError(res, 403, 'ORIGIN_NOT_ALLOWED');
  });

  test('accepts the configured frontend origin and answers CORS with credentials', async () => {
    const res = await anonymous()
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ identifier: world.users.diamondTeacher.email, password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(res.headers['access-control-allow-credentials'], 'true');
  });

  test('the health check reports the database', async () => {
    const res = await anonymous().get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, { status: 'ok', database: 'ok' });
  });

  test('unknown routes return the standard error shape', async () => {
    const res = await anonymous().get('/nope');
    expectError(res, 404, 'ROUTE_NOT_FOUND');
  });
});
