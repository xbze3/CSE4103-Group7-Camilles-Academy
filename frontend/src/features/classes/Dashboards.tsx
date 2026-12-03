'use client';

import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Badge, EmptyState, LoadingBlock, Skeleton } from '@/components/ui/Feedback';
import { Card, CardHeader } from '@/components/ui/Layout';
import { useAssessmentsForClasses, useMyAssessments } from '@/features/assessments/api';
import { AvailabilityBadge, StatusBadge } from '@/features/assessments/badges';
import { useAssignmentsForClasses } from '@/features/assignments/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMarkingQueue } from '@/features/grading/api';
import { AnnouncementsPanel } from '@/features/communication/Announcements';
import { cn } from '@/lib/cn';
import { useIsDemo } from '@/lib/fallback';
import { formatDateTime, relativeTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import type { ClassSummary } from '@/lib/api/types';
import { useMyClasses } from './api';
import { ClassCard } from './ClassCard';

/** The day and the few numbers that matter, ruled like a line in a report book. */
function DayHeader({ name, stats }: { name: string; stats: { label: string; value: number | string }[] }) {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <header className="mb-8">
      <p className="text-sm text-slate-600">{today}</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Hello, {name}</h1>
      <dl className="mt-5 flex flex-wrap border-y border-rule">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-baseline gap-2 py-3 pr-6 sm:border-r sm:border-rule sm:px-6 sm:first:pl-0 sm:last:border-r-0">
            <dd className="text-2xl font-bold tabular-nums text-ink">{stat.value}</dd>
            <dt className="text-sm text-slate-600">{stat.label}</dt>
          </div>
        ))}
      </dl>
    </header>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-bold text-ink">{children}</h2>
      {action}
    </div>
  );
}

function CourseGrid({ classes, role }: { classes: ClassSummary[]; role: 'teacher' | 'student' }) {
  if (classes.length === 0) {
    return (
      <EmptyState icon={BookOpen} title="No classes yet">
        {role === 'teacher' ? 'Classes an administrator assigns to you appear here.' : 'You are not enrolled in a class yet. Ask your campus administrator.'}
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {classes.map((item) => (
        <ClassCard key={item.id} item={item} role={role} />
      ))}
    </div>
  );
}

interface TimelineEvent {
  key: string;
  kind: 'test' | 'assignment';
  title: string;
  course: string;
  at: string;
  verb: string;
  href: string;
}

/** Moodle's "Timeline": what is coming up next, soonest first. */
function Timeline({ classes }: { classes: ClassSummary[] }) {
  const now = useNow(60_000);
  const tests = useMyAssessments('all');
  const assignments = useAssignmentsForClasses(
    classes.map((item) => ({ id: item.id, name: item.name })),
    false,
  );
  const demo = useIsDemo('assignments');

  const events: TimelineEvent[] = [];
  for (const test of tests.data ?? []) {
    if (test.availability === 'open' && test.closesAt) {
      events.push({ key: `t${test.id}`, kind: 'test', title: test.title, course: test.class.name, at: test.closesAt, verb: 'Closes', href: `/classes/${test.class.id}?tab=assessments` });
    } else if (test.availability === 'upcoming' && test.opensAt) {
      events.push({ key: `t${test.id}`, kind: 'test', title: test.title, course: test.class.name, at: test.opensAt, verb: 'Opens', href: `/classes/${test.class.id}?tab=assessments` });
    }
  }
  for (const { assignment, className } of assignments.items) {
    if (assignment.status === 'published' && new Date(assignment.dueAt).getTime() >= now.getTime()) {
      events.push({ key: `a${assignment.id}`, kind: 'assignment', title: assignment.title, course: className, at: assignment.dueAt, verb: 'Due', href: `/classes/${assignment.classId}?tab=assignments` });
    }
  }
  events.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const next = events.slice(0, 6);
  const loading = tests.isPending || assignments.isPending;

  return (
    <Card>
      <CardHeader title="Coming up" action={demo ? <Badge tone="amber">Demo data</Badge> : undefined} />
      {loading ? (
        <div className="space-y-3 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : next.length === 0 ? (
        <p className="p-5 text-sm text-slate-600">Nothing is due. New tests and assignments appear here when your teachers publish them.</p>
      ) : (
        <ul className="divide-y divide-rule">
          {next.map((event) => {
            const at = new Date(event.at);
            const soon = at.getTime() - now.getTime() < 24 * 3_600_000;
            return (
              <li key={event.key}>
                <Link href={event.href} className="group flex items-stretch gap-4 px-4 py-3 transition-colors hover:bg-slate-50">
                  <span className="w-11 shrink-0 border-r border-rule pr-3 text-center leading-tight" title={formatDateTime(event.at)}>
                    <span className="block text-xs text-slate-600">{at.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                    <span className="block text-xl font-bold tabular-nums text-ink">{at.getDate()}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink decoration-2 underline-offset-2 group-hover:underline">{event.title}</span>
                    <span className="block truncate text-sm text-slate-600">
                      {event.kind === 'test' ? 'Test' : 'Assignment'}, {event.course}
                    </span>
                    <span className={cn('mt-0.5 inline-block text-sm', soon ? 'rounded-sm bg-marker/40 px-1 font-bold text-ink' : 'text-slate-600')}>
                      {event.verb} {relativeTime(event.at, now)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Attempts with short answers waiting for marks, oldest first. */
function ToMark() {
  const queue = useMarkingQueue();
  const items = queue.data ?? [];
  return (
    <Card>
      <CardHeader title="To mark" action={items.length > 0 ? <Badge tone="amber">{items.length}</Badge> : undefined} />
      {queue.isPending ? (
        <div className="p-4">
          <Skeleton className="h-10 w-full" />
        </div>
      ) : items.length === 0 ? (
        <p className="p-5 text-sm text-slate-600">Nothing waiting. Short answers appear here when students submit a test.</p>
      ) : (
        <ul className="divide-y divide-rule">
          {items.slice(0, 6).map((item) => (
            <li key={item.attemptId}>
              <Link href={`/attempts/${item.attemptId}`} className="group block border-l-4 border-marker px-4 py-3 transition-colors hover:bg-slate-50">
                <span className="block truncate font-medium text-ink decoration-2 underline-offset-2 group-hover:underline">{item.student.name}</span>
                <span className="block truncate text-sm text-slate-600">
                  {item.assessment.title}, {item.pendingAnswers === 1 ? '1 answer' : `${item.pendingAnswers} answers`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TeacherBody({ classes, firstName }: { classes: ClassSummary[]; firstName: string }) {
  const tests = useAssessmentsForClasses(classes.map((item) => item.id));
  const drafts = tests.items.filter((item) => item.status === 'draft');
  const open = tests.items.filter((item) => item.status === 'published' && item.availability === 'open');
  const recent = [...tests.items].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, 5);
  const students = classes.reduce((sum, item) => sum + (item.activeEnrollments ?? 0), 0);

  return (
    <>
      <DayHeader
        name={firstName}
        stats={[
          { label: 'Classes', value: classes.length },
          { label: 'Students', value: students },
          { label: 'Open tests', value: tests.isPending ? '…' : open.length },
          { label: 'Draft tests', value: tests.isPending ? '…' : drafts.length },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
        <section>
          <SectionTitle>My classes</SectionTitle>
          <CourseGrid classes={classes} role="teacher" />
        </section>
        <aside className="space-y-6">
          <AnnouncementsPanel />
          <ToMark />
          <Card>
            <CardHeader title="Recent tests" />
            {tests.isPending ? (
              <div className="p-4">
                <Skeleton className="h-10 w-full" />
              </div>
            ) : recent.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">No tests yet. Open a class and create one.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {recent.map((item) => (
                  <li key={item.id}>
                    <Link href={`/assessments/${item.id}`} className="group flex items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-slate-50">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink decoration-2 underline-offset-2 group-hover:underline">{item.title}</span>
                        <span className="block truncate text-xs text-slate-500">{item.class.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {item.status && <StatusBadge status={item.status} />}
                        <AvailabilityBadge availability={item.availability} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}

export function TeacherDashboard() {
  const { user } = useAuth();
  const query = useMyClasses('active');
  return (
    <QueryBoundary query={query}>
      {(classes) => <TeacherBody classes={classes} firstName={user?.name.split(' ')[0] ?? ''} />}
    </QueryBoundary>
  );
}

function StudentBody({ classes, firstName }: { classes: ClassSummary[]; firstName: string }) {
  const open = useMyAssessments('open');
  return (
    <>
      <DayHeader
        name={firstName}
        stats={[
          { label: 'Classes', value: classes.length },
          { label: 'Open tests', value: open.isPending ? '…' : (open.data?.length ?? 0) },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
        <section>
          <SectionTitle>My classes</SectionTitle>
          <CourseGrid classes={classes} role="student" />
        </section>
        <aside className="space-y-6">
          <AnnouncementsPanel />
          <Timeline classes={classes} />
        </aside>
      </div>
    </>
  );
}

export function StudentDashboard() {
  const { user } = useAuth();
  const query = useMyClasses('active');
  if (query.isPending) return <LoadingBlock />;
  return (
    <QueryBoundary query={query}>
      {(classes) => <StudentBody classes={classes} firstName={user?.name.split(' ')[0] ?? ''} />}
    </QueryBoundary>
  );
}
