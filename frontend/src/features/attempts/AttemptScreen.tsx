'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, ListChecks, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, buttonClass } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert, Badge } from '@/components/ui/Feedback';
import { Card, CardHeader } from '@/components/ui/Layout';
import { errorMessage } from '@/lib/api/client';
import type { AnswerValue, Attempt, AttemptGrade } from '@/lib/api/types';
import { clockOffset, isAnswered, remainingMs, saveDelay, timerAnnouncement } from '@/lib/attempt';
import { formatDateTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { attemptKeys, submitAttempt, type LoadedAttempt } from './api';
import { AnswerInput, QuestionRail, ReviewList, SaveStatus, TimerPill } from './AttemptParts';
import { useAutosave } from './useAutosave';
import { MarkingView } from '@/features/grading/MarkingView';

/** The server keeps accepting answers this long after the deadline, so wait it out before asking. */
const SERVER_GRACE_MS = 6_000;

export function AttemptScreen({ loaded, canAnswer }: { loaded: LoadedAttempt; canAnswer: boolean }) {
  const { attempt } = loaded;
  if (!canAnswer) return <MarkingView loaded={loaded} />;
  if (attempt.status === 'submitted') return <SubmittedView attempt={attempt} />;
  return <TakingView key={attempt.id} loaded={loaded} />;
}

function TakingView({ loaded }: { loaded: LoadedAttempt }) {
  const { attempt } = loaded;
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState(() => new Map(attempt.questions.map((question) => [question.id, question.answer])));
  const [current, setCurrent] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const refetch = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: attemptKeys.one(attempt.id) });
  }, [queryClient, attempt.id]);
  const autosave = useAutosave(attempt.id, refetch);
  const { flush, hasUnsaved } = autosave;

  const offset = useMemo(() => clockOffset(attempt.serverNow, loaded.receivedAt), [attempt.serverNow, loaded.receivedAt]);
  const now = useNow(1_000);
  const remaining = remainingMs(attempt.deadlineAt, offset, now.getTime());
  const timeUp = remaining <= 0;

  // When time runs out: send what is queued, give the server its grace period, then reload.
  // The server has submitted the attempt by then (REQ-64).
  useEffect(() => {
    if (!timeUp) return;
    void flush();
    const timer = setTimeout(refetch, SERVER_GRACE_MS);
    return () => clearTimeout(timer);
  }, [timeUp, flush, refetch]);

  // Warn before leaving with answers not yet saved.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsaved]);

  const announcement = timerAnnouncement(remaining);
  const questions = attempt.questions;
  const question = questions[current];
  const unanswered = questions.filter((item) => !isAnswered(answers.get(item.id) ?? null)).length;

  const answer = (value: AnswerValue) => {
    setAnswers((before) => new Map(before).set(question.id, value));
    autosave.queue(question.id, value, saveDelay(question.type));
  };

  const open = (index: number) => {
    setCurrent(index);
    setReviewing(false);
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await flush();
      if (hasUnsaved()) throw new Error('unsaved');
      const result = await submitAttempt(attempt.id);
      queryClient.setQueryData(attemptKeys.one(attempt.id), result);
    } catch (error) {
      setSubmitError(
        error instanceof Error && error.message === 'unsaved'
          ? 'Some answers are not saved yet. Check your connection, then submit again.'
          : errorMessage(error),
      );
      setSubmitting(false);
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-slate-900">{attempt.assessment.title}</h1>
            <p className="truncate text-sm text-slate-500">
              {attempt.assessment.class.name}, attempt {attempt.attemptNumber}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <SaveStatus state={autosave.state} />
            <TimerPill remaining={remaining} />
          </div>
        </div>
        <p className="sr-only" aria-live="assertive">
          {announcement}
        </p>
      </header>

      {timeUp ? (
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <Loader2 className="mx-auto size-8 animate-spin text-brand-600" aria-hidden />
          <h2 className="mt-4 text-xl font-semibold text-slate-900">Time is up</h2>
          <p className="mt-1 text-slate-600">Your saved answers are being submitted.</p>
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_15.5rem]">
          <aside className="lg:sticky lg:top-24 lg:order-2 lg:self-start">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
              <QuestionRail questions={questions} answers={answers} current={reviewing ? null : current} onSelect={open} />
              <Button variant={reviewing ? 'primary' : 'secondary'} className="mt-4 w-full" onClick={() => setReviewing(true)}>
                <ListChecks className="size-4" aria-hidden /> Review and submit
              </Button>
            </div>
          </aside>

          <main className="min-w-0 lg:order-1">
            {submitError && (
              <Alert tone="error" className="mb-4">
                {submitError}
              </Alert>
            )}
            {attempt.assessment.instructions && !reviewing && current === 0 && (
              <Alert tone="info" className="mb-4">
                {attempt.assessment.instructions}
              </Alert>
            )}
            {reviewing ? (
              <Card>
                <CardHeader
                  title="Review your answers"
                  description={unanswered > 0 ? `${unanswered} not answered. Select a question to go back to it.` : 'Every question has an answer.'}
                />
                <ReviewList questions={questions} answers={answers} onOpen={open} />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
                  <Button variant="ghost" onClick={() => open(questions.length - 1)}>
                    <ArrowLeft className="size-4" aria-hidden /> Back to questions
                  </Button>
                  <Button onClick={() => setConfirming(true)}>Submit test</Button>
                </div>
              </Card>
            ) : (
              <Card>
                <div className="px-5 pb-6 pt-5 sm:px-8">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-slate-500">
                      Question {question.number} of {questions.length}
                    </p>
                    {question.maxMarks != null && <Badge tone="blue">{question.maxMarks === 1 ? '1 mark' : `${question.maxMarks} marks`}</Badge>}
                  </div>
                  <p className="mb-6 max-w-prose whitespace-pre-wrap text-lg leading-relaxed text-slate-900">{question.prompt}</p>
                  <AnswerInput key={question.id} question={question} value={answers.get(question.id) ?? null} onChange={answer} />
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:px-8">
                  <Button variant="ghost" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
                    <ArrowLeft className="size-4" aria-hidden /> Previous
                  </Button>
                  {current < questions.length - 1 ? (
                    <Button variant="secondary" onClick={() => setCurrent(current + 1)}>
                      Next <ArrowRight className="size-4" aria-hidden />
                    </Button>
                  ) : (
                    <Button onClick={() => setReviewing(true)}>Review answers</Button>
                  )}
                </div>
              </Card>
            )}
          </main>
        </div>
      )}

      <Confirm
        open={confirming}
        title="Submit this test?"
        confirmLabel="Submit test"
        cancelLabel="Keep working"
        busy={submitting}
        onConfirm={() => void submit()}
        onCancel={() => setConfirming(false)}
      >
        {unanswered > 0 ? (
          <p>
            You have not answered {unanswered === 1 ? '1 question' : `${unanswered} questions`}. Once you submit, you cannot change any answers.
          </p>
        ) : (
          <p>Once you submit, you cannot change any answers.</p>
        )}
      </Confirm>
    </div>
  );
}

const REASONS = {
  student: 'You submitted this attempt.',
  time_expired: 'Time ran out, so your saved answers were submitted for you.',
  test_closed: 'Your teacher closed the test, so your saved answers were submitted for you.',
} as const;

/** After submission (REQ-67), and again once the teacher releases the marks. */
function SubmittedView({ attempt }: { attempt: Attempt }) {
  const answers = useMemo(() => new Map(attempt.questions.map((question) => [question.id, question.answer])), [attempt.questions]);
  const answered = attempt.questions.filter((question) => isAnswered(question.answer)).length;
  const released = attempt.grade && 'id' in attempt.grade ? (attempt.grade as AttemptGrade) : null;
  const heading = useRef<HTMLDivElement>(null);
  // Move focus to the confirmation so screen readers announce it.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {released ? (
        <div ref={heading} tabIndex={-1} role="status" className="mb-8 focus:outline-none">
          <p className="text-slate-600">Your result</p>
          <p className="text-5xl font-bold tabular-nums tracking-tight text-ink">
            {released.marks}
            <span className="text-2xl font-normal text-slate-500"> / {released.maxMarks}</span>
            <span className="ml-4 rounded-sm bg-marker/50 px-2 text-3xl">{released.percent}%</span>
          </p>
          {released.feedback && (
            <blockquote className="mt-4 max-w-prose border-l-4 border-brand-600 pl-4 text-lg text-ink">{released.feedback}</blockquote>
          )}
        </div>
      ) : (
        <div ref={heading} tabIndex={-1} role="status" className="mb-8 text-center focus:outline-none">
          <CheckCircle2 className="mx-auto size-12 text-brand-600" aria-hidden />
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink">Test submitted</h1>
          <p className="mt-1 text-slate-600">{attempt.submitReason ? REASONS[attempt.submitReason] : null}</p>
        </div>
      )}
      <Card>
        <CardHeader
          title={attempt.assessment.title}
          description={`${attempt.assessment.class.name}, attempt ${attempt.attemptNumber}`}
        />
        <dl className="grid gap-x-6 gap-y-2 border-b border-slate-100 px-5 py-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Started</dt>
            <dd className="text-slate-900">{formatDateTime(attempt.startedAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Submitted</dt>
            <dd className="text-slate-900">{attempt.submittedAt ? formatDateTime(attempt.submittedAt) : 'In progress'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Answered</dt>
            <dd className="text-slate-900">
              {answered} of {attempt.questions.length}
            </dd>
          </div>
        </dl>
        <ReviewList questions={attempt.questions} answers={answers} />
      </Card>
      {!released && <p className="mt-4 text-sm text-slate-600">Your teacher will release your marks once the test has been marked.</p>}
      <Link href={released ? '/grades' : '/assessments'} className={buttonClass('secondary', 'md', 'mt-6')}>
        <ArrowLeft className="size-4" aria-hidden /> {released ? 'Back to my grades' : 'Back to assessments'}
      </Link>
    </div>
  );
}
