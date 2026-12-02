'use client';

import { useParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { PageHeader, StatCard } from '@/components/ui/Layout';
import { GradesTable } from '@/features/assignments/GradesTable';
import { useAuth } from '@/features/auth/AuthProvider';
import type { GuardianLink } from '@/lib/api/types';
import { useChildren, useChildResults } from './api';

function Results({ link }: { link: GuardianLink }) {
  const query = useChildResults(link.student.id);
  return (
    <>
      <PageHeader
        title={link.student.name}
        description={`${link.student.userCode} · results your child’s teachers have released.`}
        crumbs={[{ label: 'Dashboard', href: '/parent' }, { label: link.student.name }]}
      />
      <QueryBoundary query={query}>
        {(grades) => {
          const percentages = grades.filter((grade) => grade.maxMarks > 0).map((grade) => (grade.marks / grade.maxMarks) * 100);
          const average = percentages.length ? Math.round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length) : null;
          return (
            <div className="space-y-6">
              <Alert tone="info">Only results that a teacher has released are shown. Anything still being marked does not appear here.</Alert>
              <div className="grid max-w-md grid-cols-2 gap-3">
                <StatCard label="Released results" value={grades.length} />
                <StatCard label="Average" value={average === null ? '—' : `${average}%`} hint="Of released results" />
              </div>
              <GradesTable grades={grades} />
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
