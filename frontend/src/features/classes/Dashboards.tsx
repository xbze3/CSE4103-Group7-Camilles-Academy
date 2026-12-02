'use client';

import Link from 'next/link';
import { QueryBoundary } from '@/components/QueryBoundary';
import { EmptyState, LoadingBlock } from '@/components/ui/Feedback';
import { Card, CardHeader, PageHeader, StatCard } from '@/components/ui/Layout';
import { useAssessmentsForClasses, useMyAssessments } from '@/features/assessments/api';
import { AvailabilityBadge, StatusBadge } from '@/features/assessments/badges';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatDateTime } from '@/lib/format';
import type { ClassSummary } from '@/lib/api/types';
import { useMyClasses } from './api';
import { ClassCard } from './ClassCard';

function ClassGrid({ classes, role }: { classes: ClassSummary[]; role: 'teacher' | 'student' }) {
  if (classes.length === 0) {
    return (
      <EmptyState title="No classes yet">
        {role === 'teacher' ? 'Classes an administrator assigns to you appear here.' : 'You are not enrolled in a class yet. Ask your campus administrator.'}
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {classes.map((item) => (
        <ClassCard key={item.id} item={item} role={role} />
      ))}
    </div>
  );
}

function TeacherTests({ classes }: { classes: ClassSummary[] }) {
  const tests = useAssessmentsForClasses(classes.map((item) => item.id));
  if (tests.isPending) return <LoadingBlock />;
  const drafts = tests.items.filter((item) => item.status === 'draft');
  const open = tests.items.filter((item) => item.status === 'published' && item.availability === 'open');
  const closed = tests.items.filter((item) => item.status === 'closed' || item.availability === 'closed');
  const recent = [...tests.items].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, 5);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Draft tests" value={drafts.length} href="/assessments" />
        <StatCard label="Open now" value={open.length} href="/assessments" />
        <StatCard label="Closed" value={closed.length} href="/assessments" />
      </div>
      <Card className="mt-6">
        <CardHeader title="Recent tests" />
        {recent.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No tests yet. Open a class and create one.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div>
                  <Link href={`/assessments/${item.id}`} className="font-medium text-brand-700 hover:underline">
                    {item.title}
                  </Link>
                  <p className="text-xs text-slate-500">{item.class.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  {item.status && <StatusBadge status={item.status} />}
                  <AvailabilityBadge availability={item.availability} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export function TeacherDashboard() {
  const { user } = useAuth();
  const query = useMyClasses('active');
  return (
    <>
      <PageHeader title={`Welcome, ${user?.name.split(' ')[0] ?? ''}`} description="Your classes and the status of your tests." />
      <QueryBoundary query={query}>
        {(classes) => (
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 text-lg font-semibold text-slate-900">My classes</h2>
              <ClassGrid classes={classes} role="teacher" />
            </section>
            {classes.length > 0 && (
              <section>
                <h2 className="mb-3 text-lg font-semibold text-slate-900">Tests</h2>
                <TeacherTests classes={classes} />
              </section>
            )}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}

export function StudentDashboard() {
  const { user } = useAuth();
  const classes = useMyClasses('active');
  const open = useMyAssessments('open');
  const upcoming = useMyAssessments('upcoming');

  return (
    <>
      <PageHeader title={`Welcome, ${user?.name.split(' ')[0] ?? ''}`} description="Your classes and upcoming tests." />
      <div className="space-y-8">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Tests</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              { title: 'Open now', query: open },
              { title: 'Coming up', query: upcoming },
            ].map(({ title, query }) => (
              <Card key={title}>
                <CardHeader title={title} />
                <div className="p-1">
                  <QueryBoundary query={query}>
                    {(items) =>
                      items.length === 0 ? (
                        <p className="p-4 text-sm text-slate-500">Nothing here right now.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {items.slice(0, 5).map((item) => (
                            <li key={item.id} className="px-4 py-3">
                              <Link href={`/classes/${item.class.id}?tab=assessments`} className="font-medium text-brand-700 hover:underline">
                                {item.title}
                              </Link>
                              <p className="text-xs text-slate-500">
                                {item.class.name} · closes {formatDateTime(item.closesAt)}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )
                    }
                  </QueryBoundary>
                </div>
              </Card>
            ))}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">My classes</h2>
          <QueryBoundary query={classes}>{(items) => <ClassGrid classes={items} role="student" />}</QueryBoundary>
        </section>
      </div>
    </>
  );
}
