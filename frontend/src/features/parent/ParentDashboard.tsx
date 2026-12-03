'use client';

import Link from 'next/link';
import { AnnouncementsPanel } from '@/features/communication/Announcements';
import { ChevronRight, UserRound } from 'lucide-react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { useChildren } from './api';

export function ParentDashboard() {
  const { user } = useAuth();
  const query = useChildren();
  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.name.split(' ')[0] ?? ''}`}
        description="Your linked children and their released results."
        crumbs={[{ label: 'Dashboard' }]}
      />
      <QueryBoundary query={query}>
        {(links) =>
          links.length === 0 ? (
            <EmptyState title="No children linked yet">
              A campus administrator must verify your relationship to a student before you can see their results. Please contact your child’s campus office.
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {links.map((link) => (
                <Link
                  key={link.id}
                  href={`/parent/children/${link.student.id}`}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                    <UserRound className="size-6" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{link.student.name}</span>
                    <span className="block text-sm text-slate-500">{link.student.userCode}</span>
                    <span className="mt-0.5 block text-sm text-brand-700">View results</span>
                  </span>
                  <ChevronRight className="size-5 text-slate-400" aria-hidden />
                </Link>
              ))}
            </div>
          )
        }
      </QueryBoundary>
      <div className="mt-8 max-w-3xl">
        <AnnouncementsPanel />
      </div>
    </>
  );
}
