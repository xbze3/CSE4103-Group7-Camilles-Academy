import { describe, expect, it } from 'vitest';
import { clockOffset, describeAnswer, formatClock, isAnswered, remainingMs, timerAnnouncement, timerTone } from './attempt';

describe('attempt timer', () => {
  it('counts down against the server clock, not the device clock', () => {
    // The device clock is 2 minutes slow.
    const received = new Date('2026-12-02T09:58:00Z').getTime();
    const offset = clockOffset('2026-12-02T10:00:00Z', received);
    expect(offset).toBe(120_000);
    expect(remainingMs('2026-12-02T10:20:00Z', offset, received)).toBe(20 * 60_000);
    expect(remainingMs('2026-12-02T10:20:00Z', offset, received + 30 * 60_000)).toBe(0);
  });

  it('changes tone at five minutes and one minute', () => {
    expect(timerTone(5 * 60_000 + 1)).toBe('calm');
    expect(timerTone(5 * 60_000)).toBe('soon');
    expect(timerTone(60_000)).toBe('urgent');
  });

  it('formats the clock and rounds partial seconds up', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(1)).toBe('00:01');
    expect(formatClock(4 * 60_000 + 9_000)).toBe('04:09');
    expect(formatClock(3_909_000)).toBe('1:05:09');
  });

  it('announces only the thresholds', () => {
    expect(timerAnnouncement(10 * 60_000)).toBeNull();
    expect(timerAnnouncement(4 * 60_000)).toBe('Five minutes left.');
    expect(timerAnnouncement(30_000)).toBe('One minute left.');
    expect(timerAnnouncement(0)).toMatch(/Time is up/);
  });
});

describe('answers', () => {
  const mc = { type: 'multiple_choice' as const, options: [{ id: 1, text: 'x = 3' }, { id: 2, text: 'x = 4' }] };

  it('treats empty text and null as unanswered, false as answered', () => {
    expect(isAnswered(null)).toBe(false);
    expect(isAnswered('')).toBe(false);
    expect(isAnswered(false)).toBe(true);
    expect(isAnswered(0)).toBe(true);
  });

  it('describes answers in words', () => {
    expect(describeAnswer(mc, 2)).toBe('x = 4');
    expect(describeAnswer({ type: 'true_false' }, false)).toBe('False');
    expect(describeAnswer({ type: 'short_answer' }, 'Because')).toBe('Because');
    expect(describeAnswer(mc, null)).toBeNull();
  });
});
