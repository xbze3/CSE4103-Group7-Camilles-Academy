'use client';

import { Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlClass, Field } from '@/components/ui/Form';
import { Alert } from '@/components/ui/Feedback';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardFor } from '@/features/auth/nav';
import { errorMessage } from '@/lib/api/client';

function LoginForm() {
  const { status, user, login } = useAuth();
  const router = useRouter();
  const expired = useSearchParams().get('expired') === '1';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'authenticated' && user) router.replace(user.mustChangePassword ? '/change-password' : dashboardFor(user.role));
  }, [status, user, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      router.replace(await login(identifier.trim(), password));
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50 to-slate-100 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex size-14 items-center justify-center rounded-full bg-brand-600 text-white">
            <GraduationCap className="size-8" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold text-slate-900">Camille&apos;s Academy</h1>
          <p className="text-sm text-slate-600">Sign in to your learning platform</p>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          {expired && !error && <Alert tone="warning">Your session has expired. Please log in again.</Alert>}
          {error && <Alert tone="error">{error}</Alert>}

          <Field label="Email or user ID" required>
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={controlClass}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                required
              />
            )}
          </Field>

          <Field label="Password" required>
            {({ id, describedBy, invalid }) => (
              <div className="relative">
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  className={`${controlClass} pr-10`}
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-800"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            )}
          </Field>

          <Button type="submit" className="w-full" loading={busy}>
            Log in
          </Button>
          <p className="text-center text-xs text-slate-500">Can&apos;t sign in? Ask your campus administrator.</p>
        </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
