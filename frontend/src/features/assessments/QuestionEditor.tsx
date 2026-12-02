'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { controlClass, TextAreaField } from '@/components/ui/Form';
import type { Question } from '@/lib/api/types';

const TYPE_LABEL: Record<Question['type'], string> = {
  multiple_choice: 'Multiple choice',
  true_false: 'True / false',
  short_answer: 'Short answer',
};

const MAX_OPTIONS = 10;

interface Props {
  index: number;
  question: Question;
  disabled: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onChange: (next: Question) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}

export function QuestionEditor({ index, question, disabled, canMoveUp, canMoveDown, onChange, onRemove, onMove }: Props) {
  const options = question.options ?? [];

  function setOption(optionIndex: number, patch: Partial<{ text: string; correct: boolean }>) {
    onChange({ ...question, options: options.map((option, i) => (i === optionIndex ? { ...option, ...patch } : option)) });
  }

  function chooseCorrect(optionIndex: number) {
    onChange({ ...question, options: options.map((option, i) => ({ ...option, correct: i === optionIndex })) });
  }

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">{index + 1}</span>
          <Badge tone="blue">{TYPE_LABEL[question.type]}</Badge>
        </div>
        {!disabled && (
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" disabled={!canMoveUp} onClick={() => onMove(-1)} aria-label={`Move question ${index + 1} up`}>
              <ArrowUp className="size-4" />
            </Button>
            <Button variant="ghost" size="sm" disabled={!canMoveDown} onClick={() => onMove(1)} aria-label={`Move question ${index + 1} down`}>
              <ArrowDown className="size-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove question ${index + 1}`}>
              <Trash2 className="size-4 text-red-600" />
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <TextAreaField
          label="Question"
          rows={2}
          value={question.prompt}
          disabled={disabled}
          onChange={(event) => onChange({ ...question, prompt: event.target.value })}
        />
        <div className="space-y-1">
          <label htmlFor={`marks-${index}`} className="block text-sm font-medium text-slate-800">
            Marks
          </label>
          <input
            id={`marks-${index}`}
            type="number"
            min={0.5}
            max={1000}
            step={0.5}
            className={controlClass}
            disabled={disabled}
            value={question.maxMarks ?? ''}
            onChange={(event) => onChange({ ...question, maxMarks: event.target.value === '' ? undefined : Number(event.target.value) })}
          />
        </div>
      </div>

      {question.type === 'multiple_choice' && (
        <fieldset className="mt-3 space-y-2" disabled={disabled}>
          <legend className="text-sm font-medium text-slate-800">Options (select the correct one)</legend>
          {options.map((option, optionIndex) => (
            <div key={optionIndex} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${index}`}
                checked={option.correct}
                onChange={() => chooseCorrect(optionIndex)}
                className="size-4 text-brand-600"
                aria-label={`Option ${optionIndex + 1} is correct`}
              />
              <input
                className={controlClass}
                value={option.text}
                placeholder={`Option ${optionIndex + 1}`}
                aria-label={`Option ${optionIndex + 1} text`}
                onChange={(event) => setOption(optionIndex, { text: event.target.value })}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange({ ...question, options: options.filter((_, i) => i !== optionIndex) })}
                aria-label={`Remove option ${optionIndex + 1}`}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          {options.length < MAX_OPTIONS && (
            <Button variant="secondary" size="sm" onClick={() => onChange({ ...question, options: [...options, { text: '', correct: false }] })}>
              <Plus className="size-4" aria-hidden /> Add option
            </Button>
          )}
        </fieldset>
      )}

      {question.type === 'true_false' && (
        <fieldset className="mt-3" disabled={disabled}>
          <legend className="text-sm font-medium text-slate-800">Correct answer</legend>
          <div className="mt-1 flex gap-4">
            {[true, false].map((value) => (
              <label key={String(value)} className="flex items-center gap-2 text-sm">
                <input type="radio" name={`tf-${index}`} checked={question.correctAnswer === value} onChange={() => onChange({ ...question, correctAnswer: value })} className="size-4" />
                {value ? 'True' : 'False'}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {question.type === 'short_answer' && <p className="mt-3 text-xs text-slate-500">Short answers are marked by the teacher.</p>}
    </li>
  );
}
