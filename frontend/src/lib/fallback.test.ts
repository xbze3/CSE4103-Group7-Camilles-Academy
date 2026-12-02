import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api/client';
import { isDemo, resetDemoFlags, withFallback } from './fallback';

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
