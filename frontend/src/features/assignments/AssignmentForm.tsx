'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { CheckboxField, TextAreaField, TextField } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import type { Assignment } from '@/lib/contracts/assignments';
import { fromIsoToLocalInput, toOffsetIso } from '@/lib/format';
import { assignmentKeys, createAssignment, updateAssignment } from './api';

interface Props {
  classId: number;
  className: string;
  assignment?: Assignment;
  onClose: () => void;
}

/** Create or edit an assignment: deadline, maximum marks, late and resubmission rules. Mount it only while open. */
export function AssignmentForm({ classId, className, assignment, onClose }: Props) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [title, setTitle] = useState(assignment?.title ?? '');
  const [instructions, setInstructions] = useState(assignment?.instructions ?? '');
  const [dueAt, setDueAt] = useState(fromIsoToLocalInput(assignment?.dueAt));
  const [maxMarks, setMaxMarks] = useState(assignment ? String(assignment.maxMarks) : '20');
  const [allowLate, setAllowLate] = useState(assignment?.allowLate ?? false);
  const [allowResubmission, setAllowResubmission] = useState(assignment?.allowResubmission ?? false);
  const [publish, setPublish] = useState((assignment?.status ?? 'published') === 'published');
  const [errors, setErrors] = useState<{ title?: string; dueAt?: string; maxMarks?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!title.trim()) found.title = 'Enter a title.';
    if (!dueAt) found.dueAt = 'Set the deadline.';
    const marks = Number(maxMarks);
    if (!maxMarks || Number.isNaN(marks) || marks <= 0 || marks > 1000) found.maxMarks = 'Enter the maximum marks, from 0.5 up to 1000.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    setFailure(null);
    const body = {
      title: title.trim(),
      instructions: instructions.trim(),
      dueAt: toOffsetIso(dueAt),
      maxMarks: marks,
      allowLate,
      allowResubmission,
      status: publish ? ('published' as const) : ('draft' as const),
    };
    try {
      if (assignment) await updateAssignment(classId, assignment.id, body);
      else await createAssignment(classId, className, body);
      await queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
      messages.success(assignment ? 'Assignment updated.' : publish ? 'Assignment published to the class.' : 'Assignment saved as a draft.');
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      wide
      title={assignment ? 'Edit assignment' : 'New assignment'}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="assignment-form" loading={busy}>
            {assignment ? 'Save changes' : publish ? 'Publish' : 'Save draft'}
          </Button>
        </>
      }
    >
      <form id="assignment-form" onSubmit={submit} className="space-y-4" noValidate>
        {failure && <Alert tone="error">{failure}</Alert>}
        <TextField label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} />
        <TextAreaField label="Instructions" rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Deadline" required type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} error={errors.dueAt} />
          <TextField label="Maximum marks" required type="number" min={0.5} max={1000} step={0.5} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} error={errors.maxMarks} />
        </div>
        <CheckboxField label="Accept late work" hint="Late submissions are accepted and marked as late." checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
        <CheckboxField label="Allow resubmission" hint="Students can replace their work until you mark it. Earlier versions are kept." checked={allowResubmission} onChange={(e) => setAllowResubmission(e.target.checked)} />
        <CheckboxField label="Publish to the class" hint="Untick to keep it as a draft that students cannot see." checked={publish} onChange={(e) => setPublish(e.target.checked)} />
      </form>
    </Modal>
  );
}
