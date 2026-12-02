'use client';

import { QueryBoundary } from '@/components/QueryBoundary';
import { EmptyState } from '@/components/ui/Feedback';
import { Card, CardHeader, PageHeader } from '@/components/ui/Layout';
import { StudentAssessmentList, TeacherAssessmentTable } from '@/features/assessments/AssessmentLists';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMyClasses } from '@/features/classes/api';

function TeacherAssessments() {
  const query = useMyClasses('active');
  return (
    <QueryBoundary query={query}>
      {(classes) =>
        classes.length === 0 ? (
          <EmptyState title="No classes yet">Tests belong to a class. Classes assigned to you appear here.</EmptyState>
        ) : (
          <div className="space-y-6">
            {classes.map((item) => (
              <Card key={item.id}>
                <CardHeader title={item.name} description={`${item.code} · ${item.academicPeriod}`} />
                <div className="p-5">
                  <TeacherAssessmentTable classId={item.id} />
                </div>
              </Card>
            ))}
          </div>
        )
      }
    </QueryBoundary>
  );
}

export default function AssessmentsPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader
        title="Assessments"
        description={user.role === 'teacher' ? 'Online tests for your classes.' : 'Online tests for the classes you are enrolled in.'}
        crumbs={[{ label: 'Dashboard', href: `/${user.role}` }, { label: 'Assessments' }]}
      />
      {user.role === 'teacher' ? <TeacherAssessments /> : <StudentAssessmentList />}
    </>
  );
}
