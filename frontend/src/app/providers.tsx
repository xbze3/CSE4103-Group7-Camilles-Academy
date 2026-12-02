'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { MessagesProvider } from '@/components/Messages';
import { ApiError } from '@/lib/api/client';
import { AuthProvider } from '@/features/auth/AuthProvider';

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            // A 4xx is an answer, not a glitch: retrying it only delays the message.
            retry: (count, error) => !(error instanceof ApiError && error.status < 500 && error.status !== 0) && count < 2,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <MessagesProvider>
        <AuthProvider>{children}</AuthProvider>
      </MessagesProvider>
    </QueryClientProvider>
  );
}
