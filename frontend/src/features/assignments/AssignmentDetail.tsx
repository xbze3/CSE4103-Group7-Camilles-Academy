'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Download, Megaphone, Pencil } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { DemoNotice } from '@/components/DemoNotice';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Alert, Badge, EmptyState, LoadingBlock } from '@/components/ui/Feedback';
import { PageHeader, StatCard } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { useAuth } from '@/features/auth/AuthProvider';
import { useClass, useClassStudents } from '@/features/classes/api';
import { errorMessage } from '@/lib/api/client';
import { submissionStatus, type Assignment, type Submission } from '@/lib/contracts/assignments';
import { formatDateTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { assignmentKeys, downloadSubmission, releaseMarks, useAssignments, useSubmissions } from './api';
import { AssignmentForm } from './AssignmentForm';
import { SubmissionStatusBadge } from './badges';
import { GradeDialog } from './GradeDialog';

function Detail({ assignment, classId, className, teacherId }: { assignment: Assignment; classId: number; className: string; teacherId: number }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const now = useNow();
  const roster = useClassStudents(classId);
  const submissions = useSubmissions(assignment.id, { role: 'teacher', id: teacherId });
  const [editing, setEditing] = useState(false);
  const [grading, setGrading] = useState<Submission | null>(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [releasing, setReleasing] = useState(false);

  const rows = useMemo(() => {
    const bySubmission = new Map((submissions.data ?? []).map((item) => [item.studentId, item]));
    return (roster.data ?? [])
      .filter((entry) => entry.status === 'active')
      .map((entry) => {
        const submission = bySubmission.get(entry.studentId) ?? null;
        return { entry, submission, status: submissionStatus(assignment, submission, now) };
      });
  }, [roster.data, submissions.data, assignment, now]);

  const counts = { submitted: 0, late: 0, missing: 0, pending: 0 };
  for (const row of rows) counts[row.status] += 1;
  const waiting = (submissions.data ?? []).filter((item) => item.marks !== null && !item.released).length;

  async function release() {
    setReleasing(true);
    try {
      const result = await releaseMarks(assignment.id);
      await queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
      messages.success(`Marks released to ${result.released} student${result.released === 1 ? '' : 's'}.`);
    } catch (error) {
      messages.error(errorMessage(error));
    } finally {
      setReleasing(false);
      setConfirmRelease(false);
    }
  }

  return (
    <>
      <PageHeader
        title={assignment.title}
        description={`${className}, due ${formatDateTime(assignment.dueAt)}, ${assignment.maxMarks} marks`}
        crumbs={[
          { label: 'Dashboard', href: '/teacher' },
          { label: 'My Classes', href: '/classes' },
          { label: className, href: `/classes/${classId}?tab=assignments` },
          { label: assignment.title },
        ]}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Button>
            <Button onClick={() => setConfirmRelease(true)} disabled={waiting === 0}>
              <Megaphone className="size-4" aria-hidden /> Release marks{waiting > 0 ? ` (${waiting})` : ''}
            </Button>
          </>
        }
      />
      <DemoNotice area="assignments" />
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge tone={assignment.status === 'published' ? 'green' : 'gray'}>{assignment.status === 'published' ? 'Published' : 'Draft'}</Badge>
        <span>
          {assignment.allowLate ? 'Late work accepted' : 'No late work'}, {assignment.allowResubmission ? 'resubmission allowed' : 'no resubmission'}.
        </span>
      </div>
      {assignment.instructions && <p className="mb-6 max-w-3xl whitespace-pre-line text-sm text-slate-700">{assignment.instructions}</p>}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Submitted" value={counts.submitted} />
        <StatCard label="Late" value={counts.late} />
        <StatCard label="Missing" value={counts.missing} hint="Deadline passed, nothing submitted" />
        <StatCard label="Pending" value={counts.pending} hint="Deadline not yet reached" />
      </div>

      {roster.isPending || submissions.isPending ? (
        <LoadingBlock />
      ) : roster.isError || submissions.isError ? (
        <Alert tone="error">{errorMessage(roster.error ?? submissions.error)}</Alert>
      ) : rows.length === 0 ? (
        <EmptyState title="No students enrolled">Submissions appear here once students are enrolled in the class.</EmptyState>
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Student</Th>
              <Th>Status</Th>
              <Th>Submitted</Th>
              <Th>File</Th>
              <Th>Marks</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </THead>
          <TBody>
            {rows.map(({ entry, submission, status }) => (
              <tr key={entry.id}>
                <Td>
                  <p className="font-medium">{entry.student.name}</p>
                  <p className="text-xs text-slate-500">{entry.student.userCode}</p>
                </Td>
                <Td>
                  <SubmissionStatusBadge status={status} />
                </Td>
                <Td>{submission ? formatDateTime(submission.submittedAt) : <span className="text-slate-400">Not yet</span>}</Td>
                <Td>
                  {submission ? (
                    <span>
                      {submission.fileName}
                      {submission.version > 1 && <span className="text-xs text-slate-500"> (version {submission.version})</span>}
                    </span>
                  ) : (
                    <span className="text-slate-400">None</span>
                  )}
                </Td>
                <Td>
                  {submission && submission.marks !== null ? (
                    <span>
                      {submission.marks} / {assignment.maxMarks} <Badge tone={submission.released ? 'green' : 'amber'}>{submission.released ? 'Released' : 'Draft'}</Badge>
                    </span>
                  ) : (
                    <span className="text-slate-400">None</span>
                  )}
                </Td>
                <Td className="text-right">
                  {submission && (
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => downloadSubmission(submission)} aria-label={`Download work by ${entry.student.name}`}>
                        <Download className="size-4" />
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setGrading(submission)}>
                        {submission.marks === null ? 'Mark' : 'Edit marks'}
                      </Button>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}

      {editing && <AssignmentForm classId={classId} className={className} assignment={assignment} onClose={() => setEditing(false)} />}
      {grading && <GradeDialog assignment={assignment} submission={grading} onClose={() => setGrading(null)} />}

      <Modal
        open={confirmRelease}
        title="Release marks?"
        onClose={() => setConfirmRelease(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRelease(false)}>
              Not yet
            </Button>
            <Button loading={releasing} onClick={release}>
              Release
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          {waiting} student{waiting === 1 ? '' : 's'} will be able to see their marks and feedback, and so will their linked parents or guardians.
        </p>
      </Modal>
    </>
  );
}

export function AssignmentDetail() {
  const { user } = useAuth();
  const params = useParams<{ id: string; assignmentId: string }>();
  const classId = Number(params.id);
  const assignmentId = Number(params.assignmentId);
  const classQuery = useClass(classId);
  const assignments = useAssignments(classId, classQuery.data?.name ?? '', true);

  if (!user || user.role !== 'teacher') return <Alert tone="error">Only the class teacher can open this page.</Alert>;
  return (
    <QueryBoundary query={classQuery}>
      {(item) => (
        <QueryBoundary query={assignments}>
          {(list) => {
            const assignment = list.find((entry) => entry.id === assignmentId);
            if (!assignment) return <EmptyState title="Not found">This assignment does not exist, or you do not have access to it.</EmptyState>;
            return <Detail assignment={assignment} classId={classId} className={item.name} teacherId={user.id} />;
          }}
        </QueryBoundary>
      )}
    </QueryBoundary>
  );
}
