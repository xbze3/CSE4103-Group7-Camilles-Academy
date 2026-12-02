'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { TextAreaField, TextField } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import { checkMarks, type Assignment, type Submission } from '@/lib/contracts/assignments';
import { assignmentKeys, downloadSubmission, gradeSubmission } from './api';

/** Enter marks and feedback for one submission. They stay hidden from the student until the teacher releases them. */
export function GradeDialog({ assignment, submission, onClose }: { assignment: Assignment; submission: Submission; onClose: () => void }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [marks, setMarks] = useState(submission.marks === null ? '' : String(submission.marks));
  const [feedback, setFeedback] = useState(submission.feedback ?? '');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const problem = checkMarks(marks, assignment.maxMarks);
    setError(problem);
    if (problem) return;
    setBusy(true);
    setFailure(null);
    try {
      await gradeSubmission(submission.id, { marks: Number(marks), feedback });
      await queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
      messages.success('Marks saved as a draft. Release them when you are ready for the student to see them.');
      onClose();
    } catch (cause) {
      setFailure(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={`Mark: ${submission.studentName}`}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="grade-form" loading={busy}>
            Save draft
          </Button>
        </>
      }
    >
      <form id="grade-form" onSubmit={save} className="space-y-4" noValidate>
        {failure && <Alert tone="error">{failure}</Alert>}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm">
          <span>
            {submission.fileName}
            {submission.version > 1 && ` (version ${submission.version})`}
          </span>
          <Button variant="secondary" size="sm" onClick={() => downloadSubmission(submission)}>
            Download
          </Button>
        </div>
        <TextField label={`Marks (out of ${assignment.maxMarks})`} required type="number" min={0} max={assignment.maxMarks} step={0.5} value={marks} onChange={(e) => setMarks(e.target.value)} error={error} />
        <TextAreaField label="Feedback" rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} hint="Visible to the student once you release the marks." />
        {submission.released && <Alert tone="warning">These marks have already been released. Saving changes them for the student.</Alert>}
      </form>
    </Modal>
  );
}
