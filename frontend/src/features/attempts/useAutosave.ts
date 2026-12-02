'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '@/lib/api/client';
import type { AnswerValue } from '@/lib/api/types';
import { saveAnswers } from './api';

export type SaveState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; at: Date }
  | { status: 'error'; message: string };

const RETRY_MS = 5_000;
/** The server answers with these once the attempt can no longer change. */
const CLOSED_CODES = new Set(['ATTEMPT_EXPIRED', 'ATTEMPT_SUBMITTED']);

/**
 * Saves answers in the background (REQ-61). Changes are queued per question and sent in one
 * request; a failed save keeps its answers queued and retries, so nothing typed is lost to a
 * dropped connection. Saves never overlap, so a slow request cannot overwrite a newer answer.
 */
export function useAutosave(attemptId: number, onClosed: () => void) {
  const pending = useRef(new Map<number, AnswerValue>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const [state, setState] = useState<SaveState>({ status: 'idle' });

  const schedule = useCallback((delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), delay);
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;
    if (pending.current.size === 0) return;

    const batch = [...pending.current.entries()];
    pending.current.clear();
    setState({ status: 'saving' });
    const run = (async () => {
      try {
        await saveAnswers(
          attemptId,
          batch.map(([questionId, answer]) => ({ questionId, answer })),
        );
        setState({ status: 'saved', at: new Date() });
      } catch (error) {
        // Put the answers back unless the student has changed them again meanwhile.
        for (const [questionId, answer] of batch) {
          if (!pending.current.has(questionId)) pending.current.set(questionId, answer);
        }
        if (error instanceof ApiError && CLOSED_CODES.has(error.code)) {
          pending.current.clear();
          onClosed();
          return;
        }
        setState({ status: 'error', message: errorMessage(error) });
        schedule(RETRY_MS);
      }
    })();
    inFlight.current = run;
    await run;
    inFlight.current = null;
  }, [attemptId, onClosed, schedule]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const queue = useCallback(
    (questionId: number, answer: AnswerValue, delay: number) => {
      pending.current.set(questionId, answer);
      schedule(delay);
    },
    [schedule],
  );

  const hasUnsaved = useCallback(() => pending.current.size > 0 || inFlight.current !== null, []);

  return { state, queue, flush, hasUnsaved };
}
