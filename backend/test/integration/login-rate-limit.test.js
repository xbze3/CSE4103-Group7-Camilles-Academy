import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

// Runs in its own process, so a low limit here does not affect the other suites. The API is set
// up as it runs in Docker: behind one proxy (the website), which adds the client's address last.
process.env.LOGIN_RATE_LIMIT = '3';
process.env.TRUST_PROXY = '1';
const { resetDatabase } = await import('../support/db.js');
const { anonymous, expectError, teardown } = await import('../support/http.js');

before(() => resetDatabase());
after(teardown);

const attempt = (forwardedFor) =>
  anonymous()
    .post('/api/auth/login')
    .set('X-Forwarded-For', forwardedFor)
    .send({ identifier: `someone-${Math.random()}@school.test`, password: 'guess' });

test('login attempts are throttled per client', async () => {
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await attempt('198.51.100.1')).status, 401);
  }
  const blocked = await attempt('198.51.100.1');
  expectError(blocked, 429, 'RATE_LIMITED');
  assert.ok(blocked.headers.ratelimit);

  // Another client is not affected.
  assert.equal((await attempt('198.51.100.2')).status, 401);
});

test('addresses the client writes into X-Forwarded-For do not reset the limit (DEF-13)', async () => {
  // The client sends a different made-up address each time; the proxy adds the real one last.
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await attempt(`203.0.113.${i + 1}, 198.51.100.3`)).status, 401);
  }
  expectError(await attempt('203.0.113.99, 198.51.100.3'), 429, 'RATE_LIMITED');
});
