import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, setAuthFailureHandler } from './client';

function respond(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('api client', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    setAuthFailureHandler(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns data and meta from a success envelope and sends credentials', async () => {
    fetchMock.mockResolvedValue(respond(200, { data: [{ id: 1 }], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } }));
    const result = await api<{ id: number }[]>('/classes', { query: { page: 1, q: undefined } });
    expect(result.data).toEqual([{ id: 1 }]);
    expect(result.meta?.total).toBe(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/classes?page=1');
    expect(init.credentials).toBe('include');
  });

  it('throws an ApiError carrying code, message and request id', async () => {
    fetchMock.mockResolvedValue(
      respond(409, { error: { code: 'CLASS_ARCHIVED', message: 'This class is archived.', requestId: 'req-1' } }),
    );
    await expect(api('/classes/3', { method: 'PATCH', body: { name: 'x' } })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'CLASS_ARCHIVED',
      message: 'This class is archived.',
      requestId: 'req-1',
    });
  });

  it('resolves a 204 with no data', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const result = await api('/auth/logout', { method: 'POST' });
    expect(result.data).toBeUndefined();
  });

  it('calls the auth failure handler on 401 and on a forced password change', async () => {
    const handler = vi.fn();
    setAuthFailureHandler(handler);
    fetchMock.mockResolvedValueOnce(respond(401, { error: { code: 'SESSION_EXPIRED', message: 'Expired.' } }));
    await expect(api('/me/classes')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenLastCalledWith('expired');

    fetchMock.mockResolvedValueOnce(respond(403, { error: { code: 'PASSWORD_CHANGE_REQUIRED', message: 'Change it.' } }));
    await expect(api('/me/classes')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenLastCalledWith('password');
  });

  it('does not treat a failed login as an expired session', async () => {
    const handler = vi.fn();
    setAuthFailureHandler(handler);
    fetchMock.mockResolvedValue(respond(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Wrong.' } }));
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('turns a network failure or a non-JSON error page into a readable ApiError', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(api('/classes')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    // The backend always answers with JSON errors, so a plain-text 5xx means the proxy could not reach it.
    fetchMock.mockResolvedValueOnce(new Response('Internal Server Error', { status: 500 }));
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
      code: 'BACKEND_UNREACHABLE',
      status: 500,
      message: expect.stringMatching(/backend.*running/i),
      endpoint: 'POST /api/auth/login',
    });

    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(api('/classes')).rejects.toMatchObject({ code: 'BACKEND_UNREACHABLE', status: 502 });

    fetchMock.mockResolvedValueOnce(new Response('oops', { status: 400 }));
    await expect(api('/classes')).rejects.toMatchObject({ code: 'UNEXPECTED_RESPONSE', status: 400 });
  });

  it('sends FormData without forcing a JSON content type', async () => {
    fetchMock.mockResolvedValue(respond(201, { data: { id: 9 } }));
    const form = new FormData();
    form.append('title', 'Notes');
    await api('/classes/1/resources', { method: 'POST', form });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBe(form);
    expect(init.headers['Content-Type']).toBeUndefined();
  });
});
