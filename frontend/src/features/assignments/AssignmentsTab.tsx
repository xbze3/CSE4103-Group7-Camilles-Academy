'use client';

import Link from 'next/link';
import { FileText, Plus, Upload } from 'lucide-react';
import { useState } from 'react';
import { DemoNotice } from '@/components/DemoNotice';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Alert, Badge, EmptyState, LoadingBlock } from '@/components/ui/Feedback';
import { Card } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/cn';
import { canSubmit, submissionStatus, type Assignment } from '@/lib/contracts/assignments';
import { fileSize, formatDateTime, relativeTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { downloadSubmission, useAssignments, useSubmissions } from './api';
import { AssignmentForm } from './AssignmentForm';
import { SubmissionStatusBadge } from './badges';
import { SubmitDialog } from './SubmitDialog';

function TeacherRow({ assignment, classId }: { assignment: Assignment; classId: number }) {
  return (
    <li>
      <Link href={`/classes/${classId}/assignments/${assignment.id}`} className="group flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-brand-50/50">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-100">
          <FileText className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-brand-700 group-hover:underline">{assignment.title}</p>
          <p className="text-xs text-slate-500">
            Due {formatDateTime(assignment.dueAt)} · {assignment.maxMarks} marks · {assignment.allowLate ? 'late work accepted' : 'no late work'} ·{' '}
            {assignment.allowResubmission ? 'resubmission allowed' : 'no resubmission'}
          </p>
        </div>
        <Badge tone={assignment.status === 'published' ? 'green' : 'gray'}>{assignment.status === 'published' ? 'Published' : 'Draft'}</Badge>
      </Link>
    </li>
  );
}

const ACCENT = {
  pending: 'border-l-slate-300',
  submitted: 'border-l-green-500',
  late: 'border-l-amber-500',
  missing: 'border-l-red-500',
} as const;

function StudentCard({ assignment, actor }: { assignment: Assignment; actor: { id: number; name: string } }) {
  const now = useNow();
  const query = useSubmissions(assignment.id, { role: 'student', id: actor.id });
  const [submitting, setSubmitting] = useState(false);

  if (query.isPending) return <Card className="p-4"><LoadingBlock /></Card>;
  if (query.isError) return <Alert tone="error">Could not load your submission for “{assignment.title}”.</Alert>;

  const submission = query.data[0] ?? null;
  const status = submissionStatus(assignment, submission, now);
  const check = canSubmit(assignment, submission, now);

  return (
    <Card className={cn('border-l-4 p-4 transition-shadow hover:shadow-lift', ACCENT[status])}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">{assignment.title}</h3>
          <p className="text-sm text-slate-500">
            Due {formatDateTime(assignment.dueAt)} ({relativeTime(assignment.dueAt, now)}) · {assignment.maxMarks} marks
          </p>
        </div>
        <SubmissionStatusBadge status={status} />
      </div>
      {assignment.instructions && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{assignment.instructions}</p>}

      {submission && (
        <div className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm">
          <p>
            Your work:{' '}
            <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => downloadSubmission(submission)}>
              {submission.fileName}
            </button>{' '}
            <span className="text-slate-500">
              ({fileSize(submission.fileSize)}, {formatDateTime(submission.submittedAt)}
              {submission.version > 1 && `, version ${submission.version}`})
            </span>
          </p>
          {submission.released && submission.marks !== null ? (
            <div className="mt-1">
              <p className="font-medium text-slate-900">
                Marks: {submission.marks} / {assignment.maxMarks}
              </p>
              {submission.feedback && <p className="whitespace-pre-line text-slate-700">Feedback: {submission.feedback}</p>}
            </div>
          ) : (
            <p className="mt-1 text-slate-500">Marks have not been released yet.</p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => setSubmitting(true)} disabled={!check.ok}>
          <Upload className="size-4" aria-hidden /> {submission ? 'Resubmit' : 'Submit work'}
        </Button>
        {!check.ok && <p className="text-sm text-slate-500">{check.reason}</p>}
        {check.ok && check.late && <p className="text-sm text-amber-700">Submitting now will be marked as late.</p>}
      </div>

      {submitting && check.ok && <SubmitDialog assignment={assignment} actor={actor} resubmit={Boolean(submission)} late={check.late} onClose={() => setSubmitting(false)} />}
    </Card>
  );
}

/** Class assignments (Design Spec screen 10). Teachers manage them; students submit and see their status. */
export function AssignmentsTab({ classId, className, role, archived = false }: { classId: number; className: string; role: 'teacher' | 'student'; archived?: boolean }) {
  const { user } = useAuth();
  const teacher = role === 'teacher';
  const query = useAssignments(classId, className, teacher);
  const [creating, setCreating] = useState(false);
  if (!user) return null;

  return (
    <div className="space-y-4">
      <DemoNotice area="assignments" />
      {teacher && !archived && (
        <div className="flex justify-end">
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden /> New assignment
          </Button>
        </div>
      )}
      <QueryBoundary query={query}>
        {(items) => {
          if (items.length === 0) {
            return <EmptyState icon={FileText} title="No assignments yet">{teacher ? 'Create an assignment with a deadline and maximum marks.' : 'Assignments your teacher posts will appear here.'}</EmptyState>;
          }
          if (teacher) {
            return (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
                {items.map((assignment) => (
                  <TeacherRow key={assignment.id} assignment={assignment} classId={classId} />
                ))}
              </ul>
            );
          }
          return (
            <div className="space-y-3">
              {items.map((assignment) => (
                <StudentCard key={assignment.id} assignment={assignment} actor={{ id: user.id, name: user.name }} />
              ))}
            </div>
          );
        }}
      </QueryBoundary>
      {creating && <AssignmentForm classId={classId} className={className} onClose={() => setCreating(false)} />}
    </div>
  );
}
