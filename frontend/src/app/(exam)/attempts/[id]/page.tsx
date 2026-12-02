'use client';

import { useParams } from 'next/navigation';
import { QueryBoundary } from '@/components/QueryBoundary';
import { useAttempt } from '@/features/attempts/api';
import { AttemptScreen } from '@/features/attempts/AttemptScreen';
import { useAuth } from '@/features/auth/AuthProvider';

export default function AttemptPage() {
  const { user } = useAuth();
  const id = Number(useParams<{ id: string }>().id);
  const query = useAttempt(id);

  return (
    <QueryBoundary query={query} label="Loading the test…">
      {(loaded) => <AttemptScreen loaded={loaded} canAnswer={user?.role === 'student'} />}
    </QueryBoundary>
  );
}
