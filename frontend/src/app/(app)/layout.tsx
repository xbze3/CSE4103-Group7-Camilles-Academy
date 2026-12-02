'use client';

import { Suspense } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { LoadingBlock } from '@/components/ui/Feedback';
import { useRouteGuard } from '@/features/auth/useRouteGuard';

/** Guards every signed-in screen: session, forced password change and role. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const user = useRouteGuard();
  if (!user) return <LoadingBlock label="Loading your account…" />;
  return (
    <AppShell>
      <Suspense fallback={<LoadingBlock />}>{children}</Suspense>
    </AppShell>
  );
}
