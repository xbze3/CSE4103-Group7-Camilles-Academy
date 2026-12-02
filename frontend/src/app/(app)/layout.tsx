'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { LoadingBlock } from '@/components/ui/Feedback';
import { useAuth } from '@/features/auth/AuthProvider';
import { canAccess, dashboardFor } from '@/features/auth/nav';

/** Guards every signed-in screen: session, forced password change and role. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const target =
    status === 'anonymous'
      ? '/login'
      : user?.mustChangePassword
        ? '/change-password'
        : user && !canAccess(user.role, pathname)
          ? dashboardFor(user.role)
          : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (status === 'loading' || target || !user) return <LoadingBlock label="Loading your account…" />;
  return (
    <AppShell>
      <Suspense fallback={<LoadingBlock />}>{children}</Suspense>
    </AppShell>
  );
}
