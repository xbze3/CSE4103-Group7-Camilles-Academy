'use client';

import { AlertCircle, Check, CloudOff, Loader2, Timer } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import { describeAnswer, formatClock, isAnswered, timerTone } from '@/lib/attempt';
import type { AnswerValue, AttemptQuestion } from '@/lib/api/types';
import type { SaveState } from './useAutosave';

const TIMER_STYLES = {
  calm: 'bg-slate-100 text-slate-800 ring-slate-200',
  soon: 'bg-amber-100 text-amber-950 ring-amber-300',
  urgent: 'bg-red-600 text-white ring-red-700 animate-[pulse_1.6s_ease-in-out_infinite]',
} as const;

/** Time left on the attempt. Quiet until five minutes remain. */
export function TimerPill({ remaining }: { remaining: number }) {
  const tone = timerTone(remaining);
  return (
    <div
      className={cn('flex items-center gap-2 rounded-full px-3.5 py-1.5 ring-1 ring-inset transition-colors duration-500', TIMER_STYLES[tone])}
      title="Time left"
    >
      <Timer className="size-4" aria-hidden />
      <span className="sr-only">Time left: </span>
      <span className="text-lg font-semibold tabular-nums leading-none">{formatClock(remaining)}</span>
    </div>
  );
}

export function SaveStatus({ state }: { state: SaveState }) {
  if (state.status === 'idle') return null;
  if (state.status === 'saving') {
    return (
      <span className="flex items-center gap-1.5 text-sm text-slate-500">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Saving
      </span>
    );
  }
  if (state.status === 'saved') {
    return (
      <span className="flex items-center gap-1.5 text-sm text-slate-600">
        <Check className="size-4 text-green-600" aria-hidden />
        Saved {state.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-sm font-medium text-red-700" title={state.message}>
      <CloudOff className="size-4" aria-hidden /> Not saved yet, retrying
    </span>
  );
}

/**
 * One tile per question, filled once answered. It is the student's map of the test, so it
 * stays in view: a column beside the question on wide screens, a strip above it on phones.
 */
export function QuestionRail({
  questions,
  answers,
  current,
  onSelect,
}: {
  questions: AttemptQuestion[];
  answers: Map<number, AnswerValue>;
  current: number | null;
  onSelect: (index: number) => void;
}) {
  const answered = questions.filter((question) => isAnswered(answers.get(question.id) ?? null)).length;
  return (
    <nav aria-label="Questions">
      <p className="mb-2 text-sm text-slate-600">
        <span className="font-semibold text-slate-900">{answered}</span> of {questions.length} answered
      </p>
      <ol className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
        {questions.map((question, index) => {
          const done = isAnswered(answers.get(question.id) ?? null);
          const active = index === current;
          return (
            <li key={question.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={active ? 'step' : undefined}
                aria-label={`Question ${question.number}, ${done ? 'answered' : 'not answered'}`}
                className={cn(
                  'flex size-10 items-center justify-center rounded-lg text-sm font-semibold tabular-nums transition-colors',
                  done ? 'bg-brand-600 text-white hover:bg-brand-700' : 'border border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:text-brand-700',
                  active && 'ring-2 ring-brand-600 ring-offset-2',
                )}
              >
                {question.number}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The answer controls for one question. Large targets: many students answer on phones. */
export function AnswerInput({
  question,
  value,
  disabled,
  onChange,
}: {
  question: AttemptQuestion;
  value: AnswerValue;
  disabled?: boolean;
  onChange: (value: AnswerValue) => void;
}) {
  const name = useId();
  const choice = (key: string, label: string, selected: boolean, select: () => void) => (
    <label
      key={key}
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-slate-800 transition-colors',
        selected ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-slate-300 bg-white hover:border-brand-400',
        disabled && 'cursor-not-allowed opacity-70',
      )}
    >
      <input type="radio" name={name} className="mt-1 size-4 accent-brand-600" checked={selected} disabled={disabled} onChange={select} />
      <span className="leading-relaxed">{label}</span>
    </label>
  );

  if (question.type === 'multiple_choice') {
    return (
      <fieldset className="space-y-2.5">
        <legend className="sr-only">Choose one answer</legend>
        {(question.options ?? []).map((option) => choice(String(option.id), option.text, value === option.id, () => onChange(option.id)))}
      </fieldset>
    );
  }
  if (question.type === 'true_false') {
    return (
      <fieldset className="grid gap-2.5 sm:grid-cols-2">
        <legend className="sr-only">True or false</legend>
        {choice('true', 'True', value === true, () => onChange(true))}
        {choice('false', 'False', value === false, () => onChange(false))}
      </fieldset>
    );
  }
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-slate-700">
        Your answer
      </label>
      <textarea
        id={name}
        rows={6}
        maxLength={5000}
        disabled={disabled}
        value={typeof value === 'string' ? value : ''}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 leading-relaxed text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-50"
      />
    </div>
  );
}

/** Every question with the answer given, before the student submits (REQ-62). */
export function ReviewList({
  questions,
  answers,
  onOpen,
}: {
  questions: AttemptQuestion[];
  answers: Map<number, AnswerValue>;
  onOpen?: (index: number) => void;
}) {
  return (
    <ol className="divide-y divide-slate-100">
      {questions.map((question, index) => {
        const answer = answers.get(question.id) ?? null;
        const text = describeAnswer(question, answer);
        const marking = question.marking;
        const correct = marking?.correctAnswer;
        const body = (
          <>
            <span className="w-8 shrink-0 pt-0.5 text-sm font-bold tabular-nums text-slate-500">{question.number}</span>
            <span className="min-w-0 flex-1">
              <span className={cn('block text-ink', !marking && 'line-clamp-2')}>{question.prompt}</span>
              {text ? (
                <span className={cn('mt-1 block text-sm text-slate-700', !marking && 'line-clamp-2')}>{text}</span>
              ) : (
                <span className="mt-1 flex items-center gap-1 text-sm font-bold text-amber-800">
                  <AlertCircle className="size-3.5" aria-hidden /> Not answered
                </span>
              )}
              {correct != null && answer !== correct && (
                <span className="mt-1 block text-sm font-bold text-ink">Correct answer: {describeAnswer(question, correct)}</span>
              )}
              {marking?.feedback && <span className="mt-1 block border-l-2 border-brand-600 pl-2 text-sm text-ink">{marking.feedback}</span>}
            </span>
            {marking && (
              <span className="shrink-0 pt-0.5 text-right font-bold tabular-nums text-ink">
                {marking.marks ?? '?'}
                <span className="font-normal text-slate-500"> / {question.maxMarks}</span>
              </span>
            )}
          </>
        );
        return (
          <li key={question.id}>
            {onOpen ? (
              <button type="button" onClick={() => onOpen(index)} className="flex w-full gap-3 px-5 py-3 text-left transition-colors hover:bg-slate-50">
                {body}
              </button>
            ) : (
              <div className="flex gap-3 px-5 py-3">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
