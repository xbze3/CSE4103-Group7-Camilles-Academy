'use client';

import { DemoNotice } from '@/components/DemoNotice';
import { EmptyState } from '@/components/ui/Feedback';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import type { StudentGrade } from '@/lib/contracts/assignments';
import { formatDate } from '@/lib/format';

export function percent(grade: Pick<StudentGrade, 'marks' | 'maxMarks'>): string {
  return grade.maxMarks > 0 ? `${Math.round((grade.marks / grade.maxMarks) * 100)}%` : '—';
}

/** Released marks only. Anything not released is simply absent. */
export function GradesTable({ grades }: { grades: StudentGrade[] }) {
  return (
    <>
      <DemoNotice area="assignments" />
      {grades.length === 0 ? (
        <EmptyState title="No marks to show yet">Marks appear here after your teacher releases them.</EmptyState>
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Assignment</Th>
              <Th>Class</Th>
              <Th className="text-right">Marks</Th>
              <Th className="text-right">Percentage</Th>
              <Th>Feedback</Th>
              <Th>Released</Th>
            </tr>
          </THead>
          <TBody>
            {grades.map((grade) => (
              <tr key={`${grade.assignmentId}`}>
                <Td className="font-medium">{grade.assignmentTitle}</Td>
                <Td>{grade.className}</Td>
                <Td className="text-right">
                  {grade.marks} / {grade.maxMarks}
                </Td>
                <Td className="text-right">{percent(grade)}</Td>
                <Td className="max-w-xs whitespace-pre-line">{grade.feedback ?? '—'}</Td>
                <Td>{formatDate(grade.releasedAt)}</Td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
