import type { AnswerValue, AttemptQuestion } from '@/lib/api/types';

/**
 * How far the device clock is behind the server clock, in ms. The timer counts down against
 * the server's deadline, so a wrong clock on the student's device cannot add or remove time.
 */
export function clockOffset(serverNow: string, receivedAt: number): number {
  return new Date(serverNow).getTime() - receivedAt;
}

export function remainingMs(deadlineAt: string, offset: number, now: number): number {
  return Math.max(0, new Date(deadlineAt).getTime() - (now + offset));
}

export type TimerTone = 'calm' | 'soon' | 'urgent';

/** Amber from five minutes left, red from the last minute. */
export function timerTone(ms: number): TimerTone {
  if (ms <= 60_000) return 'urgent';
  if (ms <= 5 * 60_000) return 'soon';
  return 'calm';
}

/** 1:05:09 or 04:09. Rounds up so the clock shows 00:00 only when time has really run out. */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** Spoken by screen readers at these points only, not every second. */
export function timerAnnouncement(ms: number): string | null {
  if (ms <= 0) return 'Time is up. Your answers have been submitted.';
  if (ms <= 60_000) return 'One minute left.';
  if (ms <= 5 * 60_000) return 'Five minutes left.';
  return null;
}

export function isAnswered(answer: AnswerValue): boolean {
  return answer !== null && answer !== '';
}

/** The answer in words, for the review list. */
export function describeAnswer(question: Pick<AttemptQuestion, 'type' | 'options'>, answer: AnswerValue): string | null {
  if (!isAnswered(answer)) return null;
  if (question.type === 'multiple_choice') return question.options?.find((option) => option.id === answer)?.text ?? null;
  if (question.type === 'true_false') return answer ? 'True' : 'False';
  return String(answer);
}

/** Short answers are saved after a pause in typing; choices are saved straight away. */
export function saveDelay(type: AttemptQuestion['type']): number {
  return type === 'short_answer' ? 800 : 0;
}
