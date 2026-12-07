import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

// Runs in its own process, so a low limit here does not affect the other suites.
process.env.LOGIN_ACCOUNT_RATE_LIMIT = '3';
process.env.TRUST_PROXY = '1';
const { resetDatabase } = await import('../support/db.js');
const { anonymous, expectError, teardown } = await import('../support/http.js');
const { PASSWORD, buildWorld } = await import('../support/world.js');

let world;
before(async () => {
  await resetDatabase();
  world = await buildWorld();
});
after(teardown);

let nextAddress = 1;
// Every request seems to come from a new client, as when an attacker rotates addresses.
const login = (identifier, password) =>
  anonymous()
    .post('/api/auth/login')
    .set('X-Forwarded-For', `198.51.100.${nextAddress++}`)
    .send({ identifier, password });

test('failed logins are throttled per account, whatever address they come from (DEF-13)', async () => {
  const { email } = world.users.diamondTeacher;
  // Successful logins do not count.
  for (let i = 0; i < 4; i += 1) {
    assert.equal((await login(email, PASSWORD)).status, 200);
  }
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await login(email, 'a-guess')).status, 401);
  }
  // The identifier is matched however it is typed.
  const blocked = await login(` ${email.toUpperCase()} `, 'a-guess');
  expectError(blocked, 429, 'RATE_LIMITED');
  // Even the right password waits until the window ends.
  expectError(await login(email, PASSWORD), 429, 'RATE_LIMITED');

  // Another account is not affected.
  assert.equal((await login(world.users.diamondStudent.email, PASSWORD)).status, 200);
});
