'use client';

import Link from 'next/link';
import { ClipboardList, Plus } from 'lucide-react';
import { useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { buttonClass } from '@/components/ui/Button';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { FilterSelect } from '@/components/ui/Form';
import { Card } from '@/components/ui/Layout';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { formatDateTime } from '@/lib/format';
import type { AssessmentSummary, AssessmentStatus, Availability } from '@/lib/api/types';
import { StartTest } from '@/features/attempts/StartTest';
import { useClassAssessments, useMyAssessments } from './api';
import { AvailabilityBadge, StatusBadge } from './badges';

/** Tests of one class, as the teacher sees them (class page tab and the Assessments screen). */
export function TeacherAssessmentTable({ classId, showCreate = true }: { classId: number; showCreate?: boolean }) {
  const [status, setStatus] = useState<AssessmentStatus | ''>('');
  const query = useClassAssessments(classId, status || undefined);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterSelect label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as AssessmentStatus | '')}>
          <option value="">All tests</option>
          <option value="draft">Drafts</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
        </FilterSelect>
        {showCreate && (
          <Link href={`/classes/${classId}/assessments/new`} className={buttonClass('primary')}>
            <Plus className="size-4" aria-hidden /> New test
          </Link>
        )}
      </div>
      <QueryBoundary query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No tests yet">Create a test, save it as a draft, then publish it when it is ready.</EmptyState>
          ) : (
            <Table>
              <THead>
                <tr>
                  <Th>Title</Th>
                  <Th>Status</Th>
                  <Th>Opens</Th>
                  <Th>Closes</Th>
                  <Th className="text-right">Questions</Th>
                  <Th className="text-right">Marks</Th>
                </tr>
              </THead>
              <TBody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <Td>
                      <Link href={`/assessments/${item.id}`} className="font-medium text-brand-700 hover:underline">
                        {item.title}
                      </Link>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        {item.status && <StatusBadge status={item.status} />}
                        <AvailabilityBadge availability={item.availability} />
                      </div>
                    </Td>
                    <Td>{formatDateTime(item.opensAt)}</Td>
                    <Td>{formatDateTime(item.closesAt)}</Td>
                    <Td className="text-right">{item.questionCount}</Td>
                    <Td className="text-right">{item.totalMarks}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          )
        }
      </QueryBoundary>
    </div>
  );
}

export function StudentAssessmentCard({ item }: { item: AssessmentSummary }) {
  return (
    <Card className="p-4 transition-shadow hover:shadow-lift">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">{item.title}</h3>
          <p className="text-sm text-slate-500">
            {item.class.name} · {item.class.code}
          </p>
        </div>
        <AvailabilityBadge availability={item.availability} />
      </div>
      {item.instructions && <p className="mt-2 text-sm text-slate-700">{item.instructions}</p>}
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="inline text-slate-500">Opens: </dt>
          <dd className="inline">{formatDateTime(item.opensAt)}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">Closes: </dt>
          <dd className="inline">{formatDateTime(item.closesAt)}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">Time limit: </dt>
          <dd className="inline">{item.timeLimitMinutes ? `${item.timeLimitMinutes} min` : 'None'}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">Attempts: </dt>
          <dd className="inline">{item.myAttempts?.attemptLimit ?? item.attemptLimit}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-slate-500">
        {item.questionCount} questions · {item.totalMarks} marks
      </p>
      <StartTest item={item} />
    </Card>
  );
}

/** The student's tests, optionally for one class. */
export function StudentAssessmentList({ classId }: { classId?: number }) {
  const [availability, setAvailability] = useState<Availability | 'all'>('all');
  const query = useMyAssessments(availability);

  return (
    <div className="space-y-4">
      <FilterSelect label="Filter by availability" value={availability} onChange={(event) => setAvailability(event.target.value as Availability | 'all')}>
        <option value="all">All tests</option>
        <option value="open">Open now</option>
        <option value="upcoming">Upcoming</option>
        <option value="closed">Closed</option>
      </FilterSelect>
      <QueryBoundary query={query}>
        {(items) => {
          const visible = classId ? items.filter((item) => item.class.id === classId) : items;
          if (visible.length === 0) return <EmptyState icon={ClipboardList} title="No tests to show">Tests your teachers publish will appear here.</EmptyState>;
          return (
            <div className="space-y-3">
              {visible.map((item) => (
                <StudentAssessmentCard key={item.id} item={item} />
              ))}
            </div>
          );
        }}
      </QueryBoundary>
    </div>
  );
}

export function NoClassNotice() {
  return <Alert tone="info">You are not assigned to any class yet. Ask your campus administrator.</Alert>;
}
