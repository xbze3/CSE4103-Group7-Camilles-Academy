'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LoadingBlock } from '@/components/ui/Feedback';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardFor } from '@/features/auth/nav';

export default function Home() {
  const { status, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
    if (status === 'authenticated' && user) router.replace(user.mustChangePassword ? '/change-password' : dashboardFor(user.role));
  }, [status, user, router]);

  return <LoadingBlock />;
}
