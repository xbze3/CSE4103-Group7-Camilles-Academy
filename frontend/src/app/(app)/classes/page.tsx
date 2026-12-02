'use client';

import { useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { EmptyState } from '@/components/ui/Feedback';
import { FilterSelect } from '@/components/ui/Form';
import { PageHeader } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMyClasses } from '@/features/classes/api';
import { ClassCard } from '@/features/classes/ClassCard';

export default function MyClassesPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>('active');
  const query = useMyClasses(status);
  if (!user || (user.role !== 'teacher' && user.role !== 'student')) return null;
  const role = user.role;

  return (
    <>
      <PageHeader
        title="My Classes"
        crumbs={[{ label: 'Dashboard', href: `/${role}` }, { label: 'My Classes' }]}
        actions={
          <FilterSelect label="Show classes" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </FilterSelect>
        }
      />
      <QueryBoundary query={query}>
        {(classes) =>
          classes.length === 0 ? (
            <EmptyState title="No classes to show">{role === 'teacher' ? 'Classes assigned to you appear here.' : 'You are not enrolled in a class yet. Ask your campus administrator.'}</EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((item) => (
                <ClassCard key={item.id} item={item} role={role} />
              ))}
            </div>
          )
        }
      </QueryBoundary>
    </>
  );
}
