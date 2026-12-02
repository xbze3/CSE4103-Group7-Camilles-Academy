'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert, Badge, EmptyState } from '@/components/ui/Feedback';
import { TextAreaField, TextField } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { useMessages } from '@/components/Messages';
import { errorMessage } from '@/lib/api/client';
import type { AssessmentResults, Participation } from '@/lib/api/types';
import { formatDateTime, toOffsetIso } from '@/lib/format';
import { gradingKeys, grantException, releaseTestResults, useAssessmentResults } from './api';

const PARTICIPATION: Record<Participation, { label: string; tone: 'green' | 'amber' | 'gray' }> = {
  completed: { label: 'Completed', tone: 'green' },
  in_progress: { label: 'Attempting', tone: 'amber' },
  not_attempted: { label: 'Not attempted', tone: 'gray' },
};

type Row = AssessmentResults['students'][number];

/** Best marked attempt, the same rule the gradebook uses. */
function bestMarks(row: Row): string {
  const marked = row.attempts.filter((attempt) => attempt.grade?.marks != null);
  if (marked.length === 0) return row.attempts.some((attempt) => attempt.grade?.status === 'needs_marking') ? 'Needs marking' : 'None';
  const best = marked.reduce((a, b) => (b.grade!.marks! > a.grade!.marks! ? b : a));
  return `${best.grade!.marks} / ${best.grade!.maxMarks}`;
}

/**
 * Who has sat the test and how they did (REQ-125 to 128), with the tools to mark each attempt,
 * release results and give one student an exception.
 */
export function TestResults({ assessmentId }: { assessmentId: number }) {
  const query = useAssessmentResults(assessmentId);
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [exceptionFor, setExceptionFor] = useState<Row | null>(null);

  const release = async () => {
    setReleasing(true);
    try {
      const result = await releaseTestResults(assessmentId);
      const waiting = result.stillNeedMarking > 0 ? ` ${result.stillNeedMarking} still need marking and were not released.` : '';
      messages.success(`${result.published === 1 ? '1 result' : `${result.published} results`} released.${waiting}`);
      void queryClient.invalidateQueries({ queryKey: ['grading'] });
    } catch (failure) {
      messages.error(errorMessage(failure));
    } finally {
      setReleasing(false);
      setConfirmRelease(false);
    }
  };

  return (
    <QueryBoundary query={query}>
      {(results) => {
        const attempts = results.students.flatMap((row) => row.attempts);
        const toMark = attempts.filter((attempt) => attempt.grade?.status === 'needs_marking').length;
        const toRelease = attempts.filter((attempt) => attempt.grade?.status === 'marked').length;
        return (
          <div className="space-y-6">
            <dl className="flex flex-wrap border-y border-rule">
              {(
                [
                  ['Enrolled', results.summary.enrolled],
                  ['Completed', results.summary.completed],
                  ['Attempting now', results.summary.inProgress],
                  ['Not attempted', results.summary.notAttempted],
                  ['To mark', toMark],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-2 py-3 pr-6 sm:border-r sm:border-rule sm:px-6 sm:first:pl-0 sm:last:border-r-0">
                  <dd className="text-2xl font-bold tabular-nums text-ink">{value}</dd>
                  <dt className="text-sm text-slate-600">{label}</dt>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-slate-700">
                {toRelease > 0
                  ? `${toRelease} marked ${toRelease === 1 ? 'result is' : 'results are'} ready to release.`
                  : 'Students and parents see results only after you release them.'}
              </p>
              <Button onClick={() => setConfirmRelease(true)} disabled={toRelease === 0}>
                Release results
              </Button>
            </div>

            {results.students.length === 0 ? (
              <EmptyState title="No students enrolled">Students enrolled in the class appear here.</EmptyState>
            ) : (
              <Table>
                <THead>
                  <tr>
                    <Th>Student</Th>
                    <Th>Status</Th>
                    <Th>Attempts</Th>
                    <Th className="text-right">Best marks</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </THead>
                <TBody>
                  {results.students.map((row) => (
                    <tr key={row.student.id}>
                      <Td>
                        <span className="font-bold text-ink">{row.student.name}</span>
                        <span className="block text-sm text-slate-600">{row.student.userCode}</span>
                      </Td>
                      <Td>
                        <Badge tone={PARTICIPATION[row.participation].tone}>{PARTICIPATION[row.participation].label}</Badge>
                        {row.exception && <span className="mt-1 block text-xs text-slate-600">Has an exception</span>}
                      </Td>
                      <Td>
                        {row.attempts.length === 0 ? (
                          <span className="text-slate-500">None</span>
                        ) : (
                          <ul className="space-y-1">
                            {row.attempts.map((attempt) => (
                              <li key={attempt.id}>
                                <Link href={`/attempts/${attempt.id}`} className="font-bold text-brand-700 underline-offset-2 hover:underline">
                                  {attempt.grade?.status === 'needs_marking' ? `Mark attempt ${attempt.attemptNumber}` : `Attempt ${attempt.attemptNumber}`}
                                </Link>
                                <span className="text-sm text-slate-600">
                                  {attempt.status === 'in_progress'
                                    ? ', in progress'
                                    : `, ${attempt.grade?.marks ?? '?'} / ${attempt.grade?.maxMarks ?? '?'}${attempt.grade?.status === 'published' ? ', released' : ''}`}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </Td>
                      <Td className="text-right font-bold tabular-nums text-ink">{bestMarks(row)}</Td>
                      <Td className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setExceptionFor(row)}>
                          Exception
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}

            <Confirm
              open={confirmRelease}
              title="Release results?"
              confirmLabel="Release results"
              busy={releasing}
              onConfirm={() => void release()}
              onCancel={() => setConfirmRelease(false)}
            >
              <p>
                {toRelease === 1 ? 'One student' : `${toRelease} students`} and their parents will see the marks and your feedback.
                {toMark > 0 && ` ${toMark === 1 ? 'One attempt still needs' : `${toMark} attempts still need`} marking and will not be released.`}
              </p>
            </Confirm>
            {exceptionFor && (
              <ExceptionDialog
                assessmentId={assessmentId}
                row={exceptionFor}
                onClose={() => setExceptionFor(null)}
                onSaved={() => {
                  setExceptionFor(null);
                  void queryClient.invalidateQueries({ queryKey: gradingKeys.results(assessmentId) });
                }}
              />
            )}
          </div>
        );
      }}
    </QueryBoundary>
  );
}

/** A different window or extra attempts for one student (REQ-56). Granting again replaces it. */
function ExceptionDialog({ assessmentId, row, onClose, onSaved }: { assessmentId: number; row: Row; onClose: () => void; onSaved: () => void }) {
  const messages = useMessages();
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [extra, setExtra] = useState('');
  const [reason, setReason] = useState(row.exception?.reason ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await grantException(assessmentId, {
        studentId: row.student.id,
        ...(opensAt ? { opensAt: toOffsetIso(opensAt) } : {}),
        ...(closesAt ? { closesAt: toOffsetIso(closesAt) } : {}),
        ...(extra ? { extraAttempts: Number(extra) } : {}),
        reason: reason.trim(),
      });
      messages.success(`Exception saved for ${row.student.name}.`);
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={`Exception for ${row.student.name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={busy} disabled={!reason.trim() || (!opensAt && !closesAt && !extra)}>
            Save exception
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {row.exception && (
          <Alert tone="info">
            Current exception: {row.exception.extraAttempts > 0 ? `${row.exception.extraAttempts} extra attempts` : 'no extra attempts'}
            {row.exception.closesAt ? `, closes ${formatDateTime(row.exception.closesAt)}` : ''}. Saving replaces it.
          </Alert>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <p className="text-sm text-slate-700">Leave a date empty to keep the test&apos;s own date for this student.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Opens for this student" type="datetime-local" value={opensAt} onChange={(event) => setOpensAt(event.target.value)} />
          <TextField label="Closes for this student" type="datetime-local" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} />
        </div>
        <TextField label="Extra attempts" type="number" min={0} max={10} value={extra} onChange={(event) => setExtra(event.target.value)} />
        <TextAreaField label="Reason" required value={reason} onChange={(event) => setReason(event.target.value)} hint="Kept in the audit log, for example: absent with a medical note." />
      </div>
    </Modal>
  );
}
