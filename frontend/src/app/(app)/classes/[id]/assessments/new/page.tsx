'use client';

import { useParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';
import { AssessmentBuilder } from '@/features/assessments/AssessmentBuilder';
import { useAuth } from '@/features/auth/AuthProvider';
import { useClass } from '@/features/classes/api';

export default function NewAssessmentPage() {
  const { user } = useAuth();
  const classId = Number(useParams<{ id: string }>().id);
  const query = useClass(classId);
  if (user?.role !== 'teacher') return <Alert tone="error">Only the class teacher can create tests.</Alert>;

  return (
    <QueryBoundary query={query}>
      {(item) =>
        item.status === 'archived' ? (
          <Alert tone="info">This class is archived, so new tests cannot be created.</Alert>
        ) : (
          <>
            <PageHeader
              title="New test"
              description={`${item.name} · ${item.code}`}
              crumbs={[
                { label: 'Dashboard', href: '/teacher' },
                { label: 'My Classes', href: '/classes' },
                { label: item.name, href: `/classes/${item.id}?tab=assessments` },
                { label: 'New test' },
              ]}
            />
            <AssessmentBuilder classId={item.id} />
          </>
        )
      }
    </QueryBoundary>
  );
}
