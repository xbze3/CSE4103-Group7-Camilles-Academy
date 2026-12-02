'use client';

import { useParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';
import { useAssessment } from '@/features/assessments/api';
import { AssessmentBuilder } from '@/features/assessments/AssessmentBuilder';
import { useAuth } from '@/features/auth/AuthProvider';

export default function AssessmentPage() {
  const { user } = useAuth();
  const id = Number(useParams<{ id: string }>().id);
  const query = useAssessment(id);
  if (user?.role !== 'teacher') return <Alert tone="error">Only the class teacher can open this page.</Alert>;

  return (
    <QueryBoundary query={query}>
      {(assessment) => (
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
          <AssessmentBuilder key={assessment.id} classId={assessment.class.id} assessment={assessment} />
        </>
      )}
    </QueryBoundary>
  );
}
