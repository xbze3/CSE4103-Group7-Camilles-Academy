'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { Button, buttonClass } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert } from '@/components/ui/Feedback';
import { errorMessage } from '@/lib/api/client';
import type { AssessmentSummary } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { startAttempt } from './api';

/** Start, continue or look back at a test, from the student's test card. */
export function StartTest({ item }: { item: AssessmentSummary }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow().getTime();
  const mine = item.myAttempts;
  if (!mine) return null;

  const left = mine.attemptLimit - mine.attemptsUsed;
  const inWindow = now >= new Date(mine.opensAt).getTime() && now < new Date(mine.closesAt).getTime();
  const canStart = item.status !== 'closed' && item.availability !== null && inWindow && left > 0;
  const submitted = mine.attempts.filter((attempt) => attempt.status === 'submitted');

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const attempt = await startAttempt(item.id);
      router.push(`/attempts/${attempt.id}`);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {mine.attemptsUsed === 0 ? 'Not attempted yet.' : `${mine.attemptsUsed} of ${mine.attemptLimit} attempts used.`}
        </p>
        {mine.inProgressAttemptId ? (
          <Link href={`/attempts/${mine.inProgressAttemptId}`} className={buttonClass('primary', 'sm')}>
            <Play className="size-4" aria-hidden /> Continue test
          </Link>
        ) : (
          canStart && (
            <Button size="sm" onClick={() => setConfirming(true)}>
              <Play className="size-4" aria-hidden /> {mine.attemptsUsed === 0 ? 'Start test' : 'Start another attempt'}
            </Button>
          )
        )}
      </div>
      {submitted.length > 0 && (
        <ul className="space-y-1 text-sm">
          {submitted.map((attempt) => (
            <li key={attempt.id}>
              <Link href={`/attempts/${attempt.id}`} className="text-brand-700 hover:underline">
                Attempt {attempt.attemptNumber}
              </Link>
              <span className="text-slate-500">, submitted {formatDateTime(attempt.submittedAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <Confirm
        open={confirming}
        title={`Start ${item.title}?`}
        confirmLabel="Start test"
        busy={busy}
        onConfirm={() => void start()}
        onCancel={() => setConfirming(false)}
      >
        <ul className="list-disc space-y-1 pl-5">
          {item.timeLimitMinutes ? (
            <li>You will have {item.timeLimitMinutes} minutes. The timer keeps running if you leave the page.</li>
          ) : (
            <li>There is no time limit, but the test closes on {formatDateTime(mine.closesAt)}.</li>
          )}
          <li>Your answers are saved as you go. When time runs out, what you have saved is submitted.</li>
          <li>
            This is attempt {mine.attemptsUsed + 1} of {mine.attemptLimit}.
          </li>
        </ul>
      </Confirm>
    </div>
  );
}
