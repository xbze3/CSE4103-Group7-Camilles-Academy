'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api, setAuthFailureHandler } from '@/lib/api/client';
import type { Session, User } from '@/lib/api/types';

type Status = 'loading' | 'anonymous' | 'authenticated';

interface AuthValue {
  status: Status;
  user: User | null;
  dashboard: string | null;
  /** Signs in and returns where the user should go next. */
  login(identifier: string, password: string): Promise<string>;
  logout(): Promise<void>;
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<Session | null>(null);

  const apply = useCallback((next: Session | null) => {
    setSession(next);
    setStatus(next ? 'authenticated' : 'anonymous');
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api<Session>('/auth/me', { skipAuthHandler: true });
      apply(data);
    } catch {
      apply(null);
    }
  }, [apply]);

  // Ask the server once on load whether the cookie still stands for a signed-in user.
  useEffect(() => {
    let active = true;
    api<Session>('/auth/me', { skipAuthHandler: true })
      .then(({ data }) => active && apply(data))
      .catch(() => active && apply(null));
    return () => {
      active = false;
    };
  }, [apply]);

  // Any 401 anywhere ends the session on screen; a forced password change is requested from any page.
  useEffect(() => {
    setAuthFailureHandler((kind) => {
      if (kind === 'expired') {
        queryClient.clear();
        apply(null);
        router.replace('/login?expired=1');
      } else {
        router.replace('/change-password');
      }
    });
    return () => setAuthFailureHandler(null);
  }, [apply, queryClient, router]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const { data } = await api<Session>('/auth/login', { method: 'POST', body: { identifier, password } });
      queryClient.clear();
      apply(data);
      return data.mustChangePassword ? '/change-password' : data.dashboard;
    },
    [apply, queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST', skipAuthHandler: true });
    } catch {
      // The cookie may already be gone; the screen is cleared either way.
    }
    queryClient.clear();
    apply(null);
    router.replace('/login');
  }, [apply, queryClient, router]);

  const value = useMemo<AuthValue>(
    () => ({ status, user: session?.user ?? null, dashboard: session?.dashboard ?? null, login, logout, refresh }),
    [status, session, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
