import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api/client';
import { getReports, isDemo, resetDemoFlags, withFallback } from './fallback';

const notImplemented = (endpoint = 'GET /api/classes/3/resources') =>
  new ApiError(501, 'NOT_IMPLEMENTED', 'Listing resources is not implemented yet (owner: Clarence Lucius).', undefined, 'req-9', endpoint);

describe('withFallback', () => {
  beforeEach(() => resetDemoFlags());

  it('returns the real result and stays out of demo mode', async () => {
    const demo = vi.fn();
    await expect(withFallback('resources', async () => 'real', demo)).resolves.toBe('real');
    expect(demo).not.toHaveBeenCalled();
    expect(isDemo('resources')).toBe(false);
  });

  it('uses the demo version when the endpoint is not implemented, and keeps using it', async () => {
    const real = vi.fn().mockRejectedValue(new ApiError(501, 'NOT_IMPLEMENTED', 'Not yet.'));
    await expect(withFallback('resources', real, async () => 'demo')).resolves.toBe('demo');
    expect(isDemo('resources')).toBe(true);
    expect(isDemo('assignments')).toBe(false);

    await expect(withFallback('resources', real, async () => 'demo again')).resolves.toBe('demo again');
    expect(real).toHaveBeenCalledTimes(1);
  });

  it('treats a missing route like an unimplemented one', async () => {
    const real = async () => {
      throw new ApiError(404, 'ROUTE_NOT_FOUND', 'No such route.');
    };
    await expect(withFallback('assignments', real, async () => 'demo')).resolves.toBe('demo');
  });

  it('does not hide real answers such as a record that is not found or a forbidden call', async () => {
    const notFound = async () => {
      throw new ApiError(404, 'NOT_FOUND', 'Not found.');
    };
    await expect(withFallback('resources', notFound, async () => 'demo')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const forbidden = async () => {
      throw new ApiError(403, 'FORBIDDEN', 'No.');
    };
    await expect(withFallback('resources', forbidden, async () => 'demo')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(isDemo('resources')).toBe(false);
  });

  it('does not hide a network failure or a validation error', async () => {
    const network = async () => {
      throw new ApiError(0, 'NETWORK_ERROR', 'Offline.');
    };
    await expect(withFallback('resources', network, async () => 'demo')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});

describe('debug reports', () => {
  beforeEach(() => resetDemoFlags());

  it('records exactly what the backend answered when it falls back', async () => {
    await withFallback('resources', async () => Promise.reject(notImplemented()), async () => 'demo');
    expect(getReports('resources')).toEqual([
      expect.objectContaining({
        endpoint: 'GET /api/classes/3/resources',
        status: 501,
        code: 'NOT_IMPLEMENTED',
        message: 'Listing resources is not implemented yet (owner: Clarence Lucius).',
        requestId: 'req-9',
        ok: false,
      }),
    ]);
    expect(getReports('assignments')).toEqual([]);
  });

  it('checks each safe endpoint once in the background while in demo mode, and records the answer', async () => {
    await withFallback('resources', async () => Promise.reject(notImplemented()), async () => 'demo');

    const categories = vi.fn().mockRejectedValue(notImplemented('GET /api/classes/3/categories'));
    await withFallback('resources', categories, async () => 'demo', { probe: 'GET categories' });
    await vi.waitFor(() => expect(getReports('resources')).toHaveLength(2));
    expect(categories).toHaveBeenCalledTimes(1);

    // A second call does not probe the same endpoint again.
    await withFallback('resources', categories, async () => 'demo', { probe: 'GET categories' });
    expect(categories).toHaveBeenCalledTimes(1);
  });

  it('records a successful probe, so a developer can see the backend now answers', async () => {
    await withFallback('resources', async () => Promise.reject(notImplemented()), async () => 'demo');
    await withFallback('resources', async () => ['real'], async () => ['demo'], { probe: 'GET list' });
    await vi.waitFor(() => expect(getReports('resources').some((report) => report.ok)).toBe(true));
    expect(getReports('resources').find((report) => report.ok)).toMatchObject({ status: 200, endpoint: 'GET list' });
  });

  it('never probes anything that is not marked safe, and clears reports on reset', async () => {
    await withFallback('resources', async () => Promise.reject(notImplemented()), async () => 'demo');
    const create = vi.fn();
    await withFallback('resources', create, async () => 'demo');
    expect(create).not.toHaveBeenCalled();
    resetDemoFlags();
    expect(getReports('resources')).toEqual([]);
  });
});
