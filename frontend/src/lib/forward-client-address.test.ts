import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The Docker image loads this before the website starts (DEF-13).
import '../../forward-client-address.mjs';

let server: http.Server;
let url: string;

beforeAll(async () => {
  server = http.createServer((req, res) => res.end(req.headers['x-forwarded-for'] ?? ''));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const forwardedFor = async (headers: Record<string, string> = {}) => (await fetch(url, { headers })).text();

describe('forward-client-address', () => {
  it('adds the address the request came from', async () => {
    expect(await forwardedFor()).toMatch(/127\.0\.0\.1$/);
  });

  it('keeps what the client sent but puts the real address last', async () => {
    const value = await forwardedFor({ 'X-Forwarded-For': '203.0.113.7' });
    expect(value).toMatch(/^203\.0\.113\.7, .*127\.0\.0\.1$/);
  });
});
