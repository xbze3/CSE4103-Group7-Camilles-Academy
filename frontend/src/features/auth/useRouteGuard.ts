'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from './AuthProvider';
import { canAccess, dashboardFor } from './nav';

/**
 * Sends the visitor where they belong: to sign in, to change a temporary password, or to
 * their own dashboard when their role may not open this path. Returns the user once the page
 * may render, or null while loading or redirecting.
 */
export function useRouteGuard() {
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

  return status === 'loading' || target ? null : user;
}
