'use client';

import { useParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { PageHeader, StatCard } from '@/components/ui/Layout';
import { averagePercent, ResultsTable } from '@/features/grading/ResultsTable';
import { useStudentResults } from '@/features/grading/api';
import { OwnReport } from '@/features/reports/ReportsPage';
import { useAuth } from '@/features/auth/AuthProvider';
import type { GuardianLink } from '@/lib/api/types';
import { useChildren } from './api';

function Results({ link }: { link: GuardianLink }) {
  const query = useStudentResults(link.student.id);
  return (
    <>
      <PageHeader
        title={link.student.name}
        description={`${link.student.userCode}. Results your child’s teachers have released.`}
        crumbs={[{ label: 'Dashboard', href: '/parent' }, { label: link.student.name }]}
      />
      <QueryBoundary query={query}>
        {(results) => {
          const average = averagePercent(results);
          return (
            <div className="space-y-6">
              <Alert tone="info">Only results that a teacher has released are shown. Anything still being marked does not appear here.</Alert>
              <div className="grid max-w-md grid-cols-2 gap-3">
                <StatCard label="Released results" value={results.length} />
                <StatCard label="Average score" value={average === null ? 'None yet' : `${average}%`} hint="Of released results" />
              </div>
              <ResultsTable results={results} linkAttempts={false} />
              <div className="pt-4">
                <OwnReport studentId={link.student.id} />
              </div>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}

export function ChildResults() {
  const { user } = useAuth();
  const studentId = Number(useParams<{ studentId: string }>().studentId);
  const children = useChildren();
  if (user?.role !== 'parent') return null;

  return (
    <QueryBoundary query={children}>
      {(links) => {
        const link = links.find((item) => item.student.id === studentId);
        // A student who is not linked to this account looks exactly like one that does not exist.
        if (!link) return <EmptyState title="Not found">This page does not exist, or you do not have access to it.</EmptyState>;
        return <Results link={link} />;
      }}
    </QueryBoundary>
  );
}
