'use client';

import Link from 'next/link';
import { BookOpen, CalendarClock, ClipboardList, FileText, FolderOpen, GraduationCap, Plus, Sparkles } from 'lucide-react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Badge, EmptyState, LoadingBlock, Skeleton } from '@/components/ui/Feedback';
import { Card, CardHeader } from '@/components/ui/Layout';
import { useAssessmentsForClasses, useMyAssessments } from '@/features/assessments/api';
import { AvailabilityBadge, StatusBadge } from '@/features/assessments/badges';
import { useAssignmentsForClasses } from '@/features/assignments/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/cn';
import { useIsDemo } from '@/lib/fallback';
import { formatDateTime, relativeTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import type { ClassSummary } from '@/lib/api/types';
import { useMyClasses } from './api';
import { ClassCard } from './ClassCard';

function Hero({ name, subtitle, stats }: { name: string; subtitle: string; stats: { label: string; value: number | string }[] }) {
  return (
    <section className="banner-pattern relative mb-6 overflow-hidden rounded-2xl bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-card sm:p-8">
      <GraduationCap className="absolute -right-6 -top-6 size-44 rotate-12 text-white/10" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Welcome back, {name}</h1>
      <p className="mt-1 max-w-xl text-blue-100">{subtitle}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="min-w-24 rounded-xl bg-white/15 px-4 py-2.5 ring-1 ring-white/25 backdrop-blur-sm">
            <p className="text-2xl font-semibold leading-none">{stat.value}</p>
            <p className="mt-1 text-xs text-blue-100">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-semibold text-slate-900">{children}</h2>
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
      <CardHeader title="Timeline" icon={CalendarClock} action={demo ? <Badge tone="amber">Demo data</Badge> : undefined} />
      {loading ? (
        <div className="space-y-3 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : next.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">Nothing is due soon. Enjoy the quiet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {next.map((event) => {
            const soon = new Date(event.at).getTime() - now.getTime() < 24 * 3_600_000;
            const Icon = event.kind === 'test' ? ClipboardList : FileText;
            return (
              <li key={event.key}>
                <Link href={event.href} className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-brand-50/60">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-100">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900 group-hover:text-brand-700">{event.title}</span>
                    <span className="block truncate text-xs text-slate-500">{event.course}</span>
                  </span>
                  <span className="shrink-0 text-right" title={formatDateTime(event.at)}>
                    <span className={cn('block text-xs font-medium', soon ? 'text-amber-700' : 'text-slate-600')}>{event.verb}</span>
                    <span className={cn('block text-xs', soon ? 'text-amber-700' : 'text-slate-500')}>{relativeTime(event.at, now)}</span>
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

function QuickLinks({ links }: { links: { href: string; label: string; icon: typeof BookOpen }[] }) {
  return (
    <Card>
      <CardHeader title="Quick links" icon={Sparkles} />
      <ul className="p-2">
        {links.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-50 hover:text-brand-700">
              <Icon className="size-4 text-slate-500" aria-hidden /> {label}
            </Link>
          </li>
        ))}
      </ul>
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
      <Hero
        name={firstName}
        subtitle="Your classes, and the status of your tests."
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
          <Card>
            <CardHeader title="Recent tests" icon={ClipboardList} />
            {tests.isPending ? (
              <div className="p-4">
                <Skeleton className="h-10 w-full" />
              </div>
            ) : recent.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No tests yet. Open a class and create one.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((item) => (
                  <li key={item.id}>
                    <Link href={`/assessments/${item.id}`} className="group flex items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-brand-50/60">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-900 group-hover:text-brand-700">{item.title}</span>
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
          <QuickLinks
            links={[
              { href: '/classes', label: 'All my classes', icon: BookOpen },
              { href: '/assessments', label: 'Manage tests', icon: ClipboardList },
              ...(classes[0] ? [{ href: `/classes/${classes[0].id}/assessments/new`, label: 'Create a new test', icon: Plus }] : []),
            ]}
          />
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
      <Hero
        name={firstName}
        subtitle="Your classes and what is coming up."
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
          <Timeline classes={classes} />
          <QuickLinks
            links={[
              { href: '/classes', label: 'All my classes', icon: BookOpen },
              { href: '/assessments', label: 'My tests', icon: ClipboardList },
              { href: '/grades', label: 'My grades', icon: GraduationCap },
              ...(classes[0] ? [{ href: `/classes/${classes[0].id}?tab=resources`, label: 'Class resources', icon: FolderOpen }] : []),
            ]}
          />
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
