'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { AssignmentsTab } from '@/features/assignments/AssignmentsTab';
import { StudentAssessmentList, TeacherAssessmentTable } from '@/features/assessments/AssessmentLists';
import { useAuth } from '@/features/auth/AuthProvider';
import { ResourcesTab } from '@/features/resources/ResourcesTab';
import { formatDate } from '@/lib/format';
import type { ClassSummary } from '@/lib/api/types';
import { useClass, useClassStudents } from './api';

type TabId = 'resources' | 'assessments' | 'assignments' | 'students';

function StudentsTab({ classId }: { classId: number }) {
  const query = useClassStudents(classId);
  return (
    <QueryBoundary query={query}>
      {(roster) =>
        roster.length === 0 ? (
          <EmptyState title="No students enrolled yet">An administrator enrols students in the class.</EmptyState>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Name</Th>
                <Th>User ID</Th>
                <Th>Email</Th>
                <Th>Enrolled</Th>
              </tr>
            </THead>
            <TBody>
              {roster.map((entry) => (
                <tr key={entry.id}>
                  <Td className="font-medium">{entry.student.name}</Td>
                  <Td>{entry.student.userCode}</Td>
                  <Td>{entry.student.email}</Td>
                  <Td>{formatDate(entry.enrolledAt)}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )
      }
    </QueryBoundary>
  );
}

function ClassBody({ item, role }: { item: ClassSummary; role: 'teacher' | 'student' }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabs: TabItem<TabId>[] = [
    { id: 'resources', label: 'Resources' },
    { id: 'assessments', label: 'Assessments' },
    { id: 'assignments', label: 'Assignments' },
  ];
  if (role === 'teacher') tabs.push({ id: 'students', label: 'Students' });

  const requested = searchParams.get('tab');
  const active = (tabs.find((tab) => tab.id === requested)?.id ?? tabs[0].id) as TabId;

  return (
    <>
      <PageHeader
        title={item.name}
        description={`${item.code} · ${item.campus.name} campus · ${item.academicPeriod} · Teacher: ${item.teacher.name}`}
        crumbs={[{ label: 'Dashboard', href: `/${role}` }, { label: 'My Classes', href: '/classes' }, { label: item.name }]}
      />
      {item.status === 'archived' && (
        <Alert tone="info" className="mb-4">
          This class is archived and is read-only.
        </Alert>
      )}
      <Tabs items={tabs} active={active} onChange={(id) => router.replace(`/classes/${item.id}?tab=${id}`)} />
      {active === 'resources' && <ResourcesTab classId={item.id} role={role} archived={item.status === 'archived'} />}
      {active === 'assessments' &&
        (role === 'teacher' ? <TeacherAssessmentTable classId={item.id} showCreate={item.status === 'active'} /> : <StudentAssessmentList classId={item.id} />)}
      {active === 'assignments' && <AssignmentsTab classId={item.id} className={item.name} role={role} archived={item.status === 'archived'} />}
      {active === 'students' && <StudentsTab classId={item.id} />}
    </>
  );
}

export function ClassPage() {
  const { user } = useAuth();
  const id = Number(useParams<{ id: string }>().id);
  const query = useClass(id);
  if (!user || (user.role !== 'teacher' && user.role !== 'student')) return null;
  return <QueryBoundary query={query}>{(item) => <ClassBody item={item} role={user.role as 'teacher' | 'student'} />}</QueryBoundary>;
}
