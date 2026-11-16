import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { db } from './db.js';
import { PASSWORD } from './world.js';

export const app = createApp();

// One real listening server per test process, shared by every request and agent.
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

/** Closes the HTTP server and the database pool; call from each file's `after()`. */
export async function teardown() {
  await new Promise((resolve) => server.close(resolve));
  await db.destroy();
}

/** Returns a supertest agent that carries the session cookie of the signed-in user. */
export async function signIn(user, password = PASSWORD) {
  const agent = request.agent(baseUrl);
  const res = await agent.post('/api/auth/login').send({ identifier: user.email, password });
  assert.equal(res.status, 200, `login failed for ${user.email}: ${JSON.stringify(res.body)}`);
  return agent;
}

export function anonymous() {
  return request(baseUrl);
}

/** Asserts the standard error shape and returns the error object. */
export function expectError(res, status, code) {
  assert.equal(res.status, status, `expected ${status} ${code}, got ${res.status} ${JSON.stringify(res.body)}`);
  assert.equal(res.body.error?.code, code);
  assert.equal(typeof res.body.error.message, 'string');
  assert.equal(typeof res.body.error.requestId, 'string');
  return res.body.error;
}
