'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Alert, Badge } from '@/components/ui/Feedback';
import { useMessages } from '@/components/Messages';
import { cn } from '@/lib/cn';
import { errorDetails, errorMessage } from '@/lib/api/client';
import type { AttemptGrade, AttemptQuestion } from '@/lib/api/types';
import { describeAnswer, isAnswered } from '@/lib/attempt';
import { formatDateTime } from '@/lib/format';
import { attemptKeys, type LoadedAttempt } from '@/features/attempts/api';
import { markAttempt } from './api';

const STATUS_LABEL = { needs_marking: 'Needs marking', marked: 'Marked, not released', published: 'Released' } as const;

interface Draft {
  marks: string;
  feedback: string;
}

function draftFor(question: AttemptQuestion): Draft {
  return { marks: question.marking?.marks == null ? '' : String(question.marking.marks), feedback: question.marking?.feedback ?? '' };
}

/**
 * The teacher marks one attempt (REQ-81, 83 to 88): every answer beside the correct one, marks
 * and an optional comment per question, and feedback for the whole attempt. Automatic marks can
 * be overruled; every change is recorded.
 */
export function MarkingView({ loaded }: { loaded: LoadedAttempt }) {
  const { attempt } = loaded;
  const queryClient = useQueryClient();
  const messages = useMessages();
  const grade = attempt.grade && 'id' in attempt.grade ? (attempt.grade as AttemptGrade) : null;
  const [drafts, setDrafts] = useState(() => new Map(attempt.questions.map((question) => [question.id, draftFor(question)])));
  const [feedback, setFeedback] = useState(grade?.feedback ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Map<number, string>>(new Map());

  const set = (questionId: number, change: Partial<Draft>) =>
    setDrafts((before) => new Map(before).set(questionId, { ...before.get(questionId)!, ...change }));

  const save = async () => {
    setSaving(true);
    setError(null);
    setFieldErrors(new Map());
    const responses = attempt.questions.flatMap((question) => {
      const draft = drafts.get(question.id)!;
      if (draft.marks.trim() === '') return [];
      const original = draftFor(question);
      if (draft.marks === original.marks && draft.feedback === original.feedback) return [];
      return [{ questionId: question.id, marks: Number(draft.marks), feedback: draft.feedback.trim() || null }];
    });
    const feedbackChanged = feedback !== (grade?.feedback ?? '');
    try {
      const result = await markAttempt(attempt.id, { responses, ...(feedbackChanged ? { feedback: feedback.trim() || null } : {}) });
      queryClient.setQueryData(attemptKeys.one(attempt.id), result);
      void queryClient.invalidateQueries({ queryKey: ['grading'] });
      setDrafts(new Map(result.attempt.questions.map((question) => [question.id, draftFor(question)])));
      messages.success('Marks saved.');
    } catch (failure) {
      setError(errorMessage(failure));
      const byQuestion = new Map<number, string>();
      for (const detail of errorDetails(failure)) {
        const index = Number(detail.path.split('.')[1]);
        if (Number.isInteger(index) && responses[index]) byQuestion.set(responses[index].questionId, detail.message);
      }
      setFieldErrors(byQuestion);
    } finally {
      setSaving(false);
    }
  };

  const unmarked = attempt.questions.filter((question) => (drafts.get(question.id)?.marks ?? '') === '').length;
  const nothingToSave = !attempt.questions.some((question) => {
    const draft = drafts.get(question.id)!;
    const original = draftFor(question);
    return draft.marks !== original.marks || draft.feedback !== original.feedback;
  }) && feedback === (grade?.feedback ?? '');

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        href={`/assessments/${attempt.assessment.id}?tab=results`}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 underline-offset-2 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to results
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-slate-600">
            {attempt.assessment.title}, attempt {attempt.attemptNumber}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-ink">{attempt.student?.name ?? 'Student'}</h1>
          <p className="mt-1 text-sm text-slate-600">Submitted {formatDateTime(attempt.submittedAt)}</p>
        </div>
        {grade && (
          <div className="text-right">
            <p className="text-4xl font-bold tabular-nums text-ink">
              {grade.marks ?? '?'}
              <span className="text-xl font-normal text-slate-500"> / {grade.maxMarks}</span>
            </p>
            <Badge tone={grade.status === 'needs_marking' ? 'amber' : grade.status === 'published' ? 'green' : 'gray'}>{STATUS_LABEL[grade.status]}</Badge>
          </div>
        )}
      </header>

      {attempt.status !== 'submitted' && (
        <Alert tone="info" className="mt-6">
          This attempt is still in progress. You can mark it once it has been submitted.
        </Alert>
      )}
      {grade?.status === 'published' && (
        <Alert tone="info" className="mt-6">
          These results are released. The student and their parents see any change you save, and each change is recorded.
        </Alert>
      )}

      <ol className="mt-6 space-y-4">
        {attempt.questions.map((question) => {
          const draft = drafts.get(question.id)!;
          const needsMarks = question.type === 'short_answer' && isAnswered(question.answer) && question.marking?.marks == null;
          const correct = question.marking?.correctAnswer;
          const answered = describeAnswer(question, question.answer);
          const right = correct != null && question.answer === correct;
          return (
            <li key={question.id} className={cn('rounded-lg border border-rule bg-white', needsMarks && 'border-l-4 border-l-marker')}>
              <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
                <p className="font-bold text-slate-600">Question {question.number}</p>
                <span className="text-sm text-slate-600">{question.maxMarks === 1 ? '1 mark' : `${question.maxMarks} marks`}</span>
              </div>
              <p className="whitespace-pre-wrap px-5 pt-1 text-lg leading-relaxed text-ink">{question.prompt}</p>

              <div className="mx-5 mt-3 rounded-md bg-slate-50 px-4 py-3">
                <p className="text-sm text-slate-600">Answer</p>
                <p className="whitespace-pre-wrap text-ink">{answered ?? <span className="text-slate-500">Not answered</span>}</p>
                {correct != null && (
                  <p className={cn('mt-2 flex items-center gap-1.5 text-sm font-bold', right ? 'text-brand-700' : 'text-red-800')}>
                    {right ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
                    {right ? 'Correct' : `Incorrect. The answer is ${describeAnswer(question, correct)}.`}
                  </p>
                )}
              </div>

              <div className="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-[9rem_1fr]">
                <label className="block">
                  <span className="mb-1 block text-sm font-bold text-ink">
                    Marks {needsMarks && <span className="font-normal text-slate-600">(needed)</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={question.maxMarks ?? undefined}
                      step={0.5}
                      value={draft.marks}
                      disabled={attempt.status !== 'submitted'}
                      onChange={(event) => set(question.id, { marks: event.target.value })}
                      aria-invalid={fieldErrors.has(question.id) || undefined}
                      className="w-20 rounded-md border border-slate-300 px-3 py-2 text-right text-lg font-bold tabular-nums text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    />
                    <span className="text-slate-600">/ {question.maxMarks}</span>
                  </span>
                  {question.marking?.autoMarked && <span className="mt-1 block text-xs text-slate-600">Marked automatically</span>}
                  {fieldErrors.has(question.id) && <span className="mt-1 block text-sm text-red-800">{fieldErrors.get(question.id)}</span>}
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-bold text-ink">Comment for the student</span>
                  <textarea
                    rows={2}
                    maxLength={5000}
                    value={draft.feedback}
                    disabled={attempt.status !== 'submitted'}
                    onChange={(event) => set(question.id, { feedback: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                </label>
              </div>
            </li>
          );
        })}
      </ol>

      <label className="mt-6 block rounded-lg border border-rule bg-white px-5 py-4">
        <span className="mb-1 block font-bold text-ink">Feedback on the whole test</span>
        <span className="mb-2 block text-sm text-slate-600">The student and their parents see this with the result.</span>
        <textarea
          rows={3}
          maxLength={5000}
          value={feedback}
          disabled={attempt.status !== 'submitted'}
          onChange={(event) => setFeedback(event.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        />
      </label>

      <div className="sticky bottom-0 mt-6 border-t border-rule bg-paper/95 py-3 backdrop-blur">
        {error && (
          <Alert tone="error" className="mb-3">
            {error}
          </Alert>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-700">{unmarked === 0 ? 'Every answer has marks.' : `${unmarked} ${unmarked === 1 ? 'answer needs' : 'answers need'} marks.`}</p>
          <Button onClick={() => void save()} loading={saving} disabled={nothingToSave || attempt.status !== 'submitted'}>
            Save marks
          </Button>
        </div>
      </div>
    </div>
  );
}
