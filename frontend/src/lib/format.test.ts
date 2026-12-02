import { describe, expect, it } from 'vitest';
import { fileSize, formatDateTime, fromIsoToLocalInput, toOffsetIso } from './format';

describe('format helpers', () => {
  it('converts a datetime-local value to an ISO string that carries an offset', () => {
    const iso = toOffsetIso('2026-12-01T09:00');
    expect(iso).toMatch(/(Z|[+-]\d{2}:\d{2})$/);
    expect(new Date(iso).getTime()).toBe(new Date('2026-12-01T09:00').getTime());
  });

  it('round-trips an ISO date into a datetime-local value in local time', () => {
    const local = fromIsoToLocalInput('2026-12-01T13:00:00.000Z');
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(new Date(local).getTime()).toBe(new Date('2026-12-01T13:00:00.000Z').getTime());
  });

  it('formats file sizes', () => {
    expect(fileSize(512)).toBe('512 B');
    expect(fileSize(1536)).toBe('1.5 KB');
    expect(fileSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('returns a dash for a missing date', () => {
    expect(formatDateTime(null)).toBe('Not set');
    expect(formatDateTime('not a date')).toBe('Not set');
  });
});
