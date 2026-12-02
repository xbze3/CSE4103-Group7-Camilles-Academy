'use client';

import { BookOpen, CalendarDays, ClipboardList, FileText, FolderOpen, MapPin, UserRound, Users } from 'lucide-react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { Breadcrumbs } from '@/components/ui/Layout';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { AssignmentsTab } from '@/features/assignments/AssignmentsTab';
import { StudentAssessmentList, TeacherAssessmentTable } from '@/features/assessments/AssessmentLists';
import { useAuth } from '@/features/auth/AuthProvider';
import { ResourcesTab } from '@/features/resources/ResourcesTab';
import { formatDate } from '@/lib/format';
import type { ClassSummary } from '@/lib/api/types';
import { useClass, useClassStudents } from './api';
import { courseGradient } from './courseStyle';

type TabId = 'resources' | 'assessments' | 'assignments' | 'students';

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
  return (
    <header className="mb-5">
      <Breadcrumbs items={[{ label: 'Dashboard', href: `/${role}` }, { label: 'My Classes', href: '/classes' }, { label: item.name }]} />
      <div className={`banner-pattern relative overflow-hidden rounded-2xl bg-linear-to-br p-6 text-white shadow-card sm:p-8 ${courseGradient(item.id)}`}>
        <BookOpen className="absolute -right-4 -top-4 size-40 rotate-12 text-white/10" aria-hidden />
        <span className="inline-block rounded-md bg-white/20 px-2.5 py-0.5 text-xs font-semibold tracking-wide ring-1 ring-white/30">{item.code}</span>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{item.name}</h1>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-blue-50">
          <li className="flex items-center gap-2">
            <UserRound className="size-4" aria-hidden /> Teacher: {item.teacher.name}
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4" aria-hidden /> {item.campus.name} campus
          </li>
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4" aria-hidden /> {item.academicPeriod}
          </li>
          {role === 'teacher' && item.activeEnrollments !== undefined && (
            <li className="flex items-center gap-2">
              <Users className="size-4" aria-hidden /> {item.activeEnrollments} students
            </li>
          )}
        </ul>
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
  if (role === 'teacher') tabs.push({ id: 'students', label: 'Students', icon: Users });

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
      <div key={active} className="fade-in">
        {active === 'resources' && <ResourcesTab classId={item.id} role={role} archived={item.status === 'archived'} />}
        {active === 'assessments' &&
          (role === 'teacher' ? <TeacherAssessmentTable classId={item.id} showCreate={item.status === 'active'} /> : <StudentAssessmentList classId={item.id} />)}
        {active === 'assignments' && <AssignmentsTab classId={item.id} className={item.name} role={role} archived={item.status === 'archived'} />}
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
