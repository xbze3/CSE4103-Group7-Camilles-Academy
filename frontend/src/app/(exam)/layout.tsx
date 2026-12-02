'use client';

import { LoadingBlock } from '@/components/ui/Feedback';
import { useRouteGuard } from '@/features/auth/useRouteGuard';

/**
 * Exam mode: the same sign-in and role checks as the rest of the app, but without the side
 * navigation, so a student taking a test sees only the test.
 */
export default function ExamLayout({ children }: { children: React.ReactNode }) {
  const user = useRouteGuard();
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <LoadingBlock label="Loading your account…" />
      </div>
    );
  }
  return <div className="min-h-screen">{children}</div>;
}
