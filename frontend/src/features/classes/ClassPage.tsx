'use client';

import { ClipboardList, FileText, FolderOpen, Table2, Users } from 'lucide-react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { Breadcrumbs } from '@/components/ui/Layout';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { AssignmentsTab } from '@/features/assignments/AssignmentsTab';
import { StudentAssessmentList, TeacherAssessmentTable } from '@/features/assessments/AssessmentLists';
import { useAuth } from '@/features/auth/AuthProvider';
import { GradebookTab } from '@/features/grading/GradebookTab';
import { ResourcesTab } from '@/features/resources/ResourcesTab';
import { formatDate } from '@/lib/format';
import type { ClassSummary } from '@/lib/api/types';
import { useClass, useClassStudents } from './api';
import { subjectColour } from './courseStyle';

type TabId = 'resources' | 'assessments' | 'assignments' | 'gradebook' | 'students';

function StudentsTab({ classId }: { classId: number }) {
  const query = useClassStudents(classId);
  return (
    <QueryBoundary query={query}>
      {(roster) =>
        roster.length === 0 ? (
          <EmptyState icon={Users} title="No students enrolled yet">
            An administrator enrols students in the class.
          </EmptyState>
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

function CourseHeader({ item, role }: { item: ClassSummary; role: 'teacher' | 'student' }) {
  const colour = subjectColour(item.subject);
  const details: [string, string][] = [
    ['Teacher', item.teacher.name],
    ['Campus', item.campus.name],
    ['Term', item.academicPeriod],
  ];
  if (role === 'teacher' && item.activeEnrollments !== undefined) details.push(['Students', String(item.activeEnrollments)]);
  return (
    <header className="mb-6">
      <Breadcrumbs items={[{ label: 'Dashboard', href: `/${role}` }, { label: 'My Classes', href: '/classes' }, { label: item.name }]} />
      <div className="flex overflow-hidden rounded-lg border border-rule bg-white">
        <span aria-hidden className="w-4 shrink-0 sm:w-5" style={{ backgroundColor: colour }} />
        <div className="min-w-0 flex-1 px-5 pt-5 sm:px-7 sm:pt-6">
          <p className="font-bold" style={{ color: colour }}>
            {item.code}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{item.name}</h1>
          <dl className="mt-4 grid border-t border-rule text-sm sm:grid-cols-4 sm:divide-x sm:divide-rule">
            {details.map(([label, value]) => (
              <div key={label} className="flex gap-3 border-b border-rule py-2 sm:block sm:border-b-0 sm:px-4 sm:py-3 sm:first:pl-0">
                <dt className="w-20 shrink-0 text-slate-500 sm:w-auto">{label}</dt>
                <dd className="truncate font-medium text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </header>
  );
}

function ClassBody({ item, role }: { item: ClassSummary; role: 'teacher' | 'student' }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabs: TabItem<TabId>[] = [
    { id: 'resources', label: 'Resources', icon: FolderOpen },
    { id: 'assessments', label: 'Assessments', icon: ClipboardList },
    { id: 'assignments', label: 'Assignments', icon: FileText },
  ];
  if (role === 'teacher') tabs.push({ id: 'gradebook', label: 'Gradebook', icon: Table2 }, { id: 'students', label: 'Students', icon: Users });

  const requested = searchParams.get('tab');
  const active = (tabs.find((tab) => tab.id === requested)?.id ?? tabs[0].id) as TabId;

  return (
    <>
      <CourseHeader item={item} role={role} />
      {item.status === 'archived' && (
        <Alert tone="info" className="mb-4">
          This class is archived and is read-only.
        </Alert>
      )}
      <Tabs items={tabs} active={active} onChange={(id) => router.replace(`/classes/${item.id}?tab=${id}`)} />
      <div key={active}>
        {active === 'resources' && <ResourcesTab classId={item.id} role={role} archived={item.status === 'archived'} />}
        {active === 'assessments' &&
          (role === 'teacher' ? <TeacherAssessmentTable classId={item.id} showCreate={item.status === 'active'} /> : <StudentAssessmentList classId={item.id} />)}
        {active === 'assignments' && <AssignmentsTab classId={item.id} className={item.name} role={role} archived={item.status === 'archived'} />}
        {active === 'gradebook' && <GradebookTab classId={item.id} archived={item.status === 'archived'} />}
        {active === 'students' && <StudentsTab classId={item.id} />}
      </div>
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
