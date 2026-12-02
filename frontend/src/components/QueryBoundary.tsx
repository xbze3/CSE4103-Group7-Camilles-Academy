'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError, errorMessage } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Alert, EmptyState, LoadingBlock } from '@/components/ui/Feedback';

/** Loading, failure and not-found states for a query, so every screen handles them the same way. */
export function QueryBoundary<T>({ query, children, label }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; label?: string }) {
  if (query.isPending) return <LoadingBlock label={label} />;
  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    if (notFound) {
      return <EmptyState title="Not found">This page does not exist, or you do not have access to it.</EmptyState>;
    }
    return (
      <Alert tone="error" title="This could not be loaded">
        <p>{errorMessage(query.error)}</p>
        <Button variant="secondary" size="sm" className="mt-2" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </Alert>
    );
  }
  return <>{children(query.data)}</>;
}
