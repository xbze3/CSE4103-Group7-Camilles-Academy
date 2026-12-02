'use client';

import Link from 'next/link';
import { GraduationCap } from 'lucide-react';
import { EmptyState } from '@/components/ui/Feedback';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import type { Result } from '@/lib/api/types';
import { formatDate } from '@/lib/format';

const KIND: Record<Result['kind'], string> = { test: 'Test', assignment: 'Assignment', manual: 'Class work' };

/**
 * Released results only (REQ-90). Students can open a test to see each answer marked;
 * parents see the totals and the teacher's feedback.
 */
export function ResultsTable({ results, linkAttempts }: { results: Result[]; linkAttempts: boolean }) {
  if (results.length === 0) {
    return (
      <EmptyState icon={GraduationCap} title="No results yet">
        Results appear here once a teacher has marked the work and released it.
      </EmptyState>
    );
  }
  return (
    <Table>
      <THead>
        <tr>
          <Th>Work</Th>
          <Th>Class</Th>
          <Th className="text-right">Marks</Th>
          <Th className="text-right">Score</Th>
          <Th>Teacher&apos;s feedback</Th>
          <Th>Released</Th>
        </tr>
      </THead>
      <TBody>
        {results.map((result) => (
          <tr key={`${result.kind}-${result.id}`}>
            <Td>
              {linkAttempts && result.attemptId ? (
                <Link href={`/attempts/${result.attemptId}`} className="font-bold text-brand-700 underline-offset-2 hover:underline">
                  {result.title}
                </Link>
              ) : (
                <span className="font-bold text-ink">{result.title}</span>
              )}
              <span className="block text-sm text-slate-600">{KIND[result.kind]}</span>
            </Td>
            <Td>{result.class.name}</Td>
            <Td className="text-right tabular-nums">
              {result.marks} / {result.maxMarks}
            </Td>
            <Td className="text-right text-lg font-bold tabular-nums text-ink">{result.percent}%</Td>
            <Td className="max-w-xs whitespace-pre-line text-slate-700">{result.feedback ?? 'None given'}</Td>
            <Td>{formatDate(result.releasedAt)}</Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}

/** Average of released percentages, for the parent summary. */
export function averagePercent(results: Result[]): number | null {
  if (results.length === 0) return null;
  return Math.round(results.reduce((sum, result) => sum + result.percent, 0) / results.length);
}
