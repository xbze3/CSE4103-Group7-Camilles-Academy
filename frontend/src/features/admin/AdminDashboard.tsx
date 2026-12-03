'use client';

import Link from 'next/link';
import { AnnouncementsPanel } from '@/features/communication/Announcements';
import { BookOpen, GraduationCap, UserCheck, Users } from 'lucide-react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Card, CardHeader, PageHeader, StatCard } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Campus, CampusCounts } from '@/lib/api/types';
import { useActivity, useAdminOverview, useCampuses } from './api';

function CountsGrid({ counts }: { counts: CampusCounts }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Students" value={counts.students} href="/admin/users" icon={GraduationCap} />
      <StatCard label="Teachers" value={counts.teachers} href="/admin/users" icon={Users} />
      <StatCard label="Active classes" value={counts.activeClasses} href="/admin/classes" icon={BookOpen} />
      <StatCard label="Active enrolments" value={counts.activeEnrollments} href="/admin/enrollments" icon={UserCheck} />
    </div>
  );
}

function CampusCard({ campus }: { campus: Campus }) {
  return (
    <Card className="p-4">
      <h3 className="font-semibold text-slate-900">{campus.name}</h3>
      <p className="text-xs text-slate-500">{campus.code}</p>
      <dl className="mt-3 text-sm">
        {(
          [
            ['Students', campus.counts.students],
            ['Teachers', campus.counts.teachers],
            ['Parents', campus.counts.parents],
            ['Active classes', campus.counts.activeClasses],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-t border-rule py-1.5">
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-bold tabular-nums text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function AdminDashboard() {
  const { user } = useAuth();
  const academyWide = Boolean(user?.academyWide);
  const overview = useAdminOverview(academyWide);
  const campuses = useCampuses();
  const activity = useActivity();

  return (
    <>
      <PageHeader
        title="Administrator dashboard"
        description={academyWide ? 'All four campuses.' : 'The campuses you administer.'}
        crumbs={[{ label: 'Dashboard' }]}
      />
      <div className="space-y-8">
        {academyWide && (
          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">Academy totals</h2>
            <QueryBoundary query={overview}>{(data) => <CountsGrid counts={data.totals} />}</QueryBoundary>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Campuses</h2>
          <QueryBoundary query={campuses}>
            {(list) => (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {list.map((campus) => (
                  <CampusCard key={campus.id} campus={campus} />
                ))}
              </div>
            )}
          </QueryBoundary>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Activity in the last 7 days</h2>
          <QueryBoundary query={activity}>
            {(data) => (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Successful sign-ins" value={data.signIns.succeeded} hint={plural(data.signIns.distinctUsers, 'different user')} />
                <StatCard label="Failed sign-ins" value={data.signIns.failed} />
                <StatCard label="Access denied" value={data.accessDenied} />
                <StatCard label="Signed in right now" value={data.activeUsers} hint={plural(data.activeSessions, 'session')} />
              </div>
            )}
          </QueryBoundary>
          <p className="mt-2 text-sm text-slate-500">
            See the full record in the{' '}
            <Link href="/admin/audit" className="text-brand-700 hover:underline">
              audit log
            </Link>
            .
          </p>
        </section>

        <section>
          <Card>
            <CardHeader title="Quick links" />
            <ul className="grid gap-2 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['/admin/users', 'Manage accounts'],
                ['/admin/classes', 'Manage subject classes'],
                ['/admin/enrollments', 'Enrol students'],
                ['/admin/guardian-links', 'Verify guardian links'],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="block rounded-md border border-slate-200 px-3 py-2 font-medium text-brand-700 hover:bg-brand-50">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </section>
        <AnnouncementsPanel />
      </div>
    </>
  );
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
