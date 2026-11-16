import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

// Runs in its own process, so a low limit here does not affect the other suites.
process.env.LOGIN_RATE_LIMIT = '3';
const { resetDatabase } = await import('../support/db.js');
const { anonymous, expectError, teardown } = await import('../support/http.js');

before(() => resetDatabase());
after(teardown);

test('login attempts are throttled per client', async () => {
  for (let i = 0; i < 3; i += 1) {
    const res = await anonymous().post('/api/auth/login').send({ identifier: 'someone@school.test', password: 'guess' });
    assert.equal(res.status, 401);
  }
  const blocked = await anonymous().post('/api/auth/login').send({ identifier: 'someone@school.test', password: 'guess' });
  expectError(blocked, 429, 'RATE_LIMITED');
  assert.ok(blocked.headers.ratelimit);
});
