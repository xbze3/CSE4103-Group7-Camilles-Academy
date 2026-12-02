'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Table2 } from 'lucide-react';
import { useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { useMessages } from '@/components/Messages';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/api/client';
import type { Gradebook, GradebookCell } from '@/lib/api/types';
import { addManualGrade, gradingKeys, releaseManualColumn, useGradebook } from './api';

/** Each state reads differently, so missing or unmarked work is never mistaken for a zero (REQ-99). */
function Cell({ cell, markHref }: { cell: GradebookCell; markHref: string | null }) {
  switch (cell.status) {
    case 'published':
      return <span className="font-bold tabular-nums text-ink">{cell.marks}</span>;
    case 'marked':
      return (
        <span className="tabular-nums text-ink" title="Marked, not released yet">
          {cell.marks}
          <span className="ml-1 text-xs text-slate-500">not released</span>
        </span>
      );
    case 'needs_marking':
      return markHref ? (
        <Link href={markHref} className="rounded-sm bg-marker/50 px-1.5 py-0.5 text-sm font-bold text-ink underline-offset-2 hover:underline">
          Mark
        </Link>
      ) : (
        <span className="text-sm font-bold text-ink">To mark</span>
      );
    case 'missing':
      return <span className="text-sm font-bold text-red-800">Missing</span>;
    case 'not_submitted':
      return <span className="text-sm text-slate-500">Not yet</span>;
    default:
      return <span className="text-sm text-slate-400">None</span>;
  }
}

type Column = Gradebook['columns'][number];

function columnHref(classId: number, column: Column): string {
  return column.kind === 'assignment' ? `/classes/${classId}/assignments/${column.assignmentId}` : `/assessments/${column.assessmentId}?tab=results`;
}

/** Where "Mark" goes: the attempt for a test, the assignment's submissions for an assignment. */
function markLink(classId: number, column: Column, cell: GradebookCell): string | null {
  if (column.kind === 'assignment') return `/classes/${classId}/assignments/${column.assignmentId}`;
  return cell.attemptId ? `/attempts/${cell.attemptId}` : null;
}

export function GradebookTab({ classId, archived }: { classId: number; archived: boolean }) {
  const query = useGradebook(classId);
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [adding, setAdding] = useState(false);

  const releaseColumn = async (title: string) => {
    try {
      const result = await releaseManualColumn(classId, title);
      messages.success(`${result.published === 1 ? '1 mark' : `${result.published} marks`} released for ${title}.`);
      void queryClient.invalidateQueries({ queryKey: ['grading'] });
    } catch (failure) {
      messages.error(errorMessage(failure));
    }
  };

  return (
    <QueryBoundary query={query}>
      {(book) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-slate-700">
              Published tests and assignments, and marks for work done in class. Bold marks are released; the overall score only counts work that has marks.
            </p>
            {!archived && (
              <Button variant="secondary" onClick={() => setAdding(true)} disabled={book.rows.length === 0}>
                <Plus className="size-4" aria-hidden /> Add a mark
              </Button>
            )}
          </div>

          {book.columns.length === 0 ? (
            <EmptyState icon={Table2} title="Nothing in the gradebook yet">
              Published tests and assignments appear here as columns. You can also add marks for work done in class.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-rule bg-white">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-rule">
                    <th scope="col" className="sticky left-0 z-10 bg-white px-4 py-3 text-left font-bold text-slate-700">
                      Student
                    </th>
                    {book.columns.map((column) => {
                      const releasable =
                        column.kind === 'manual' && book.rows.some((row) => row.cells[column.key]?.status === 'marked');
                      return (
                        <th key={column.key} scope="col" className="min-w-32 border-l border-rule px-4 py-3 text-left align-bottom font-bold text-slate-700">
                          {column.kind !== 'manual' ? (
                            <Link href={columnHref(classId, column)} className="text-ink underline-offset-2 hover:underline">
                              {column.title}
                            </Link>
                          ) : (
                            <span className="text-ink">{column.title}</span>
                          )}
                          <span className="block font-normal text-slate-500">out of {column.maxMarks}</span>
                          {releasable && !archived && (
                            <button
                              type="button"
                              onClick={() => void releaseColumn(column.title)}
                              className="mt-1 text-xs font-bold text-brand-700 underline underline-offset-2"
                            >
                              Release
                            </button>
                          )}
                        </th>
                      );
                    })}
                    <th scope="col" className="border-l-2 border-ink/20 px-4 py-3 text-right font-bold text-slate-700">
                      Overall
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {book.rows.map((row) => (
                    <tr key={row.student.id} className="border-b border-rule last:border-b-0">
                      <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-2.5 text-left font-normal">
                        <span className="font-bold text-ink">{row.student.name}</span>
                      </th>
                      {book.columns.map((column) => (
                        <td key={column.key} className="border-l border-rule px-4 py-2.5">
                          <Cell cell={row.cells[column.key]} markHref={markLink(classId, column, row.cells[column.key])} />
                        </td>
                      ))}
                      <td className={cn('border-l-2 border-ink/20 px-4 py-2.5 text-right text-base font-bold tabular-nums', row.overall.percent == null ? 'text-slate-400' : 'text-ink')}>
                        {row.overall.percent == null ? 'None' : `${row.overall.percent}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {adding && (
            <ManualMarkDialog
              classId={classId}
              book={book}
              onClose={() => setAdding(false)}
              onSaved={() => {
                setAdding(false);
                void queryClient.invalidateQueries({ queryKey: gradingKeys.gradebook(classId) });
              }}
            />
          )}
        </div>
      )}
    </QueryBoundary>
  );
}

/** A mark for work done outside the platform (REQ-94). It is saved unreleased. */
function ManualMarkDialog({ classId, book, onClose, onSaved }: { classId: number; book: Gradebook; onClose: () => void; onSaved: () => void }) {
  const messages = useMessages();
  const manualTitles = book.columns.filter((column) => column.kind === 'manual');
  const [studentId, setStudentId] = useState(String(book.rows[0]?.student.id ?? ''));
  const [title, setTitle] = useState(manualTitles[0]?.title ?? '');
  const [maxMarks, setMaxMarks] = useState(String(manualTitles[0]?.maxMarks ?? ''));
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = `titles-${classId}`;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await addManualGrade(classId, {
        studentId: Number(studentId),
        title: title.trim(),
        maxMarks: Number(maxMarks),
        marks: Number(marks),
        feedback: feedback.trim() || null,
      });
      messages.success('Mark saved. Release it from the gradebook when the column is complete.');
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="Add a mark"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={busy} disabled={!studentId || !title.trim() || !maxMarks || marks === ''}>
            Save mark
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <SelectField label="Student" value={studentId} onChange={(event) => setStudentId(event.target.value)}>
          {book.rows.map((row) => (
            <option key={row.student.id} value={row.student.id}>
              {row.student.name}
            </option>
          ))}
        </SelectField>
        <TextField
          label="What the mark is for"
          required
          list={listId}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            const existing = manualTitles.find((column) => column.title === event.target.value);
            if (existing) setMaxMarks(String(existing.maxMarks));
          }}
          hint="For example: Oral presentation. Use the same name to add to an existing column."
        />
        <datalist id={listId}>
          {manualTitles.map((column) => (
            <option key={column.key} value={column.title} />
          ))}
        </datalist>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Marks" type="number" min={0} step={0.5} required value={marks} onChange={(event) => setMarks(event.target.value)} />
          <TextField label="Out of" type="number" min={0.5} step={0.5} required value={maxMarks} onChange={(event) => setMaxMarks(event.target.value)} />
        </div>
        <TextAreaField label="Feedback" value={feedback} onChange={(event) => setFeedback(event.target.value)} />
      </div>
    </Modal>
  );
}
