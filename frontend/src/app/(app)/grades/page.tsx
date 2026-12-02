'use client';

import { QueryBoundary } from '@/components/QueryBoundary';
import { PageHeader } from '@/components/ui/Layout';
import { useMyGrades } from '@/features/assignments/api';
import { GradesTable } from '@/features/assignments/GradesTable';
import { useAuth } from '@/features/auth/AuthProvider';

export default function MyGradesPage() {
  const { user } = useAuth();
  const query = useMyGrades(user?.id ?? 0);
  if (!user) return null;
  return (
    <>
      <PageHeader title="My Grades" description="Marks and feedback your teachers have released." crumbs={[{ label: 'Dashboard', href: '/student' }, { label: 'My Grades' }]} />
      <QueryBoundary query={query}>{(grades) => <GradesTable grades={grades} />}</QueryBoundary>
    </>
  );
}
