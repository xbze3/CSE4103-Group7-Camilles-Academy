'use client';

import { QueryBoundary } from '@/components/QueryBoundary';
import { PageHeader } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMyResults } from '@/features/grading/api';
import { ResultsTable } from '@/features/grading/ResultsTable';
import { OwnReport } from '@/features/reports/ReportsPage';

export default function MyGradesPage() {
  const { user } = useAuth();
  const query = useMyResults();
  if (!user) return null;
  return (
    <>
      <PageHeader
        title="My Grades"
        description="Marks and feedback your teachers have released. Open a test to see how each answer was marked."
        crumbs={[{ label: 'Dashboard', href: '/student' }, { label: 'My Grades' }]}
      />
      <QueryBoundary query={query}>{(results) => <ResultsTable results={results} linkAttempts />}</QueryBoundary>
      <div className="mt-10">
        <OwnReport />
      </div>
    </>
  );
}
