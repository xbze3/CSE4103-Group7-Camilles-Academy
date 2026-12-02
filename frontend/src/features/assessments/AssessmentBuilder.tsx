'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { CheckboxField, TextAreaField, TextField } from '@/components/ui/Form';
import { Card, CardHeader } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { errorDetails, errorMessage } from '@/lib/api/client';
import type { Assessment, Question, QuestionType } from '@/lib/api/types';
import { closeAssessment, createAssessment, publishAssessment, updateAssessment } from './api';
import { buildAssessmentPayload, emptyForm, formFromAssessment, type AssessmentForm } from './payload';
import { QuestionEditor } from './QuestionEditor';
import { AvailabilityBadge, StatusBadge } from './badges';

function newQuestion(type: QuestionType): Question {
  if (type === 'multiple_choice') {
    return { type, prompt: '', options: [{ text: '', correct: false }, { text: '', correct: false }] };
  }
  return { type, prompt: '' };
}

/** Create or edit a test (Design Spec screen 8). Drafts change freely; published tests keep their rules. */
export function AssessmentBuilder({ classId, assessment }: { classId: number; assessment?: Assessment }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [form, setForm] = useState<AssessmentForm>(() => (assessment ? formFromAssessment(assessment) : emptyForm()));
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ path: string; message: string }[]>([]);
  const [busy, setBusy] = useState<null | 'save' | 'publish' | 'close'>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);

  const status = assessment?.status ?? 'draft';
  const closed = status === 'closed';
  const opened = status === 'published' && (assessment?.availability === 'open' || assessment?.availability === 'closed');
  const lockQuestions = closed || opened;
  const lockAll = closed;

  const set = <K extends keyof AssessmentForm>(key: K, value: AssessmentForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const setQuestion = (index: number, next: Question) => set('questions', form.questions.map((q, i) => (i === index ? next : q)));

  function move(index: number, direction: -1 | 1) {
    const next = [...form.questions];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    set('questions', next);
  }

  /** Saves the draft or the allowed changes and returns the stored test. */
  async function persist(): Promise<Assessment> {
    const payload = buildAssessmentPayload(form);
    let saved: Assessment;
    if (!assessment) {
      saved = await createAssessment(classId, payload);
    } else if (opened) {
      // After a test opens, its questions and opening date are fixed.
      const { questions: _questions, opensAt: _opensAt, ...allowed } = payload;
      void _questions;
      void _opensAt;
      saved = await updateAssessment(assessment.id, allowed);
    } else {
      saved = await updateAssessment(assessment.id, payload);
    }
    await queryClient.invalidateQueries({ queryKey: ['assessments'] });
    return saved;
  }

  function validate(): boolean {
    if (!form.title.trim()) {
      setTitleError('Enter a title for the test.');
      return false;
    }
    setTitleError(null);
    return true;
  }

  async function run(kind: 'save' | 'publish', action: () => Promise<void>) {
    setError(null);
    setProblems([]);
    if (!validate()) return;
    setBusy(kind);
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
      setProblems(errorDetails(failure));
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    run('save', async () => {
      const saved = await persist();
      messages.success(assessment ? 'Changes saved.' : 'Draft saved.');
      if (!assessment) router.replace(`/assessments/${saved.id}`);
    });

  const publish = () =>
    run('publish', async () => {
      const saved = await persist();
      await publishAssessment(saved.id);
      await queryClient.invalidateQueries({ queryKey: ['assessments'] });
      messages.success('The test is published.');
      router.replace(`/classes/${classId}?tab=assessments`);
    });

  async function close() {
    if (!assessment) return;
    setBusy('close');
    try {
      await closeAssessment(assessment.id);
      await queryClient.invalidateQueries({ queryKey: ['assessments'] });
      messages.success('The test is closed.');
      setConfirmClose(false);
    } catch (failure) {
      setConfirmClose(false);
      setError(errorMessage(failure));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {assessment && (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={assessment.status} />
          <AvailabilityBadge availability={assessment.availability} />
          <span className="text-sm text-slate-500">
            {assessment.questionCount} questions · {assessment.totalMarks} marks
          </span>
        </div>
      )}

      {closed && <Alert tone="info">This test is closed and can no longer be changed.</Alert>}
      {opened && <Alert tone="warning">This test has opened. Its questions and opening date are fixed; other details can still change.</Alert>}
      {error && (
        <Alert tone="error" title={error}>
          {problems.length > 0 && (
            <ul className="list-disc pl-5">
              {problems.map((problem, index) => (
                <li key={`${problem.path}-${index}`}>{problem.message}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <Card>
        <CardHeader title="Details" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <TextField className="sm:col-span-2" label="Title" required value={form.title} disabled={lockAll} error={titleError} onChange={(e) => set('title', e.target.value)} maxLength={200} />
          <TextAreaField className="sm:col-span-2" label="Instructions" value={form.instructions} disabled={lockAll} onChange={(e) => set('instructions', e.target.value)} />
          <TextField label="Time limit (minutes)" type="number" min={1} max={300} value={form.timeLimit} disabled={lockAll} onChange={(e) => set('timeLimit', e.target.value)} hint="Leave empty for an untimed test." />
          <TextField label="Attempts allowed" type="number" min={1} max={10} value={form.attemptLimit} disabled={lockAll} onChange={(e) => set('attemptLimit', e.target.value)} hint="Leave empty to use the academy default." />
          <TextField label="Opens" type="datetime-local" value={form.opensAt} disabled={lockQuestions} onChange={(e) => set('opensAt', e.target.value)} hint="Leave empty to open as soon as it is published." />
          <TextField label="Closes" type="datetime-local" value={form.closesAt} disabled={lockAll} onChange={(e) => set('closesAt', e.target.value)} hint="Required to publish." />
          <CheckboxField
            className="sm:col-span-2"
            label="Shuffle questions"
            hint="Each student sees the questions, and the options of multiple-choice questions, in a different order."
            checked={form.shuffleQuestions}
            disabled={lockAll}
            onChange={(e) => set('shuffleQuestions', e.target.checked)}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`Questions (${form.questions.length})`}
          description="Add questions one at a time. A draft can stay incomplete; publishing checks marks and answers."
        />
        <div className="space-y-4 p-5">
          {form.questions.length === 0 ? (
            <p className="text-sm text-slate-500">No questions yet.</p>
          ) : (
            <ol className="space-y-4">
              {form.questions.map((question, index) => (
                <QuestionEditor
                  key={index}
                  index={index}
                  question={question}
                  disabled={lockQuestions}
                  canMoveUp={index > 0}
                  canMoveDown={index < form.questions.length - 1}
                  onChange={(next) => setQuestion(index, next)}
                  onRemove={() => set('questions', form.questions.filter((_, i) => i !== index))}
                  onMove={(direction) => move(index, direction)}
                />
              ))}
            </ol>
          )}
          {!lockQuestions && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => set('questions', [...form.questions, newQuestion('multiple_choice')])}>
                <Plus className="size-4" aria-hidden /> Multiple choice
              </Button>
              <Button variant="secondary" size="sm" onClick={() => set('questions', [...form.questions, newQuestion('true_false')])}>
                <Plus className="size-4" aria-hidden /> True / false
              </Button>
              <Button variant="secondary" size="sm" onClick={() => set('questions', [...form.questions, newQuestion('short_answer')])}>
                <Plus className="size-4" aria-hidden /> Short answer
              </Button>
            </div>
          )}
        </div>
      </Card>

      {!closed && (
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:mx-0 md:rounded-lg md:border">
          <div>
            {status === 'published' && (
              <Button variant="danger" onClick={() => setConfirmClose(true)} disabled={busy !== null}>
                Close test
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={save} loading={busy === 'save'} disabled={busy !== null}>
              {status === 'draft' ? 'Save draft' : 'Save changes'}
            </Button>
            {status === 'draft' && (
              <Button onClick={publish} loading={busy === 'publish'} disabled={busy !== null}>
                Publish
              </Button>
            )}
          </div>
        </div>
      )}

      <Modal
        open={confirmClose}
        title="Close this test?"
        onClose={() => setConfirmClose(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClose(false)}>
              Keep it open
            </Button>
            <Button variant="danger" loading={busy === 'close'} onClick={close}>
              Close test
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">Students will no longer be able to start it, and it becomes read-only. This cannot be undone.</p>
      </Modal>
    </div>
  );
}
