'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { Field, controlClass } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import type { Assignment } from '@/lib/contracts/assignments';
import { ACCEPT_ATTRIBUTE, ACCEPTED_TYPES_LABEL, MAX_UPLOAD_MB, validateUpload } from '@/lib/files';
import { fileSize, formatDateTime } from '@/lib/format';
import { assignmentKeys, submitWork } from './api';

interface Props {
  assignment: Assignment;
  actor: { id: number; name: string };
  resubmit: boolean;
  late: boolean;
  onClose: () => void;
}

/** Upload completed work. Mount it only while open. */
export function SubmitDialog({ assignment, actor, resubmit, late, onClose }: Props) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function choose(next: File | null) {
    setFile(next);
    setFileError(next ? (validateUpload(next) ?? undefined) : undefined);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setFileError('Choose the file you want to submit.');
      return;
    }
    const problem = validateUpload(file);
    if (problem) {
      setFileError(problem);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await submitWork(assignment.id, file, actor);
      await queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
      messages.success(late ? 'Work submitted. It has been marked as late.' : resubmit ? 'Your new version has been submitted.' : 'Work submitted.');
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={resubmit ? `Resubmit: ${assignment.title}` : `Submit: ${assignment.title}`}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="submit-form" loading={busy} disabled={Boolean(fileError)}>
            {resubmit ? 'Resubmit' : 'Submit work'}
          </Button>
        </>
      }
    >
      <form id="submit-form" onSubmit={submit} className="space-y-4" noValidate>
        {failure && <Alert tone="error">{failure}</Alert>}
        <p className="text-sm text-slate-600">Deadline: {formatDateTime(assignment.dueAt)}</p>
        {late && <Alert tone="warning">The deadline has passed. Your work will be accepted and marked as late.</Alert>}
        {resubmit && <Alert tone="info">This replaces your earlier version. Earlier versions are kept on record.</Alert>}
        <Field label="Your work" required error={fileError} hint={`${ACCEPTED_TYPES_LABEL}, up to ${MAX_UPLOAD_MB} MB.`}>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              className={controlClass}
              onChange={(event) => choose(event.target.files?.[0] ?? null)}
            />
          )}
        </Field>
        {file && !fileError && (
          <p className="text-xs text-slate-500">
            {file.name} · {fileSize(file.size)}
          </p>
        )}
        {busy && (
          <div role="progressbar" aria-label="Uploading" className="space-y-1">
            <div className="h-1.5 overflow-hidden rounded bg-slate-200">
              <div className="h-full w-full animate-pulse bg-brand-600" />
            </div>
            <p className="text-xs text-slate-500">Uploading…</p>
          </div>
        )}
      </form>
    </Modal>
  );
}
