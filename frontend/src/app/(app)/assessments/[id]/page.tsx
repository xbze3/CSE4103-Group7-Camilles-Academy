'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';
import { Tabs } from '@/components/ui/Tabs';
import { useAssessment } from '@/features/assessments/api';
import { AssessmentBuilder } from '@/features/assessments/AssessmentBuilder';
import { useAuth } from '@/features/auth/AuthProvider';
import { TestResults } from '@/features/grading/TestResults';

type TabId = 'results' | 'test';

export default function AssessmentPage() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = Number(useParams<{ id: string }>().id);
  const query = useAssessment(id);
  if (user?.role !== 'teacher') return <Alert tone="error">Only the class teacher can open this page.</Alert>;

  return (
    <QueryBoundary query={query}>
      {(assessment) => {
        // A draft has no results yet; a published test opens on its results.
        const hasResults = assessment.status !== 'draft';
        const requested = searchParams.get('tab') as TabId | null;
        const active: TabId = hasResults ? (requested ?? 'results') : 'test';
        return (
          <>
            <PageHeader
              title={assessment.title}
              description={`${assessment.class.name} (${assessment.class.code})`}
              crumbs={[
                { label: 'Dashboard', href: '/teacher' },
                { label: 'My Classes', href: '/classes' },
                { label: assessment.class.name, href: `/classes/${assessment.class.id}?tab=assessments` },
                { label: assessment.title },
              ]}
            />
            {hasResults && (
              <Tabs<TabId>
                items={[
                  { id: 'results', label: 'Results' },
                  { id: 'test', label: 'Questions and settings' },
                ]}
                active={active}
                onChange={(tab) => router.replace(`/assessments/${id}?tab=${tab}`)}
              />
            )}
            {active === 'results' ? (
              <TestResults assessmentId={assessment.id} />
            ) : (
              <AssessmentBuilder key={assessment.id} classId={assessment.class.id} assessment={assessment} />
            )}
          </>
        );
      }}
    </QueryBoundary>
  );
}
