'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlClass, Field } from '@/components/ui/Form';
import { Alert } from '@/components/ui/Feedback';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardFor } from '@/features/auth/nav';
import { errorMessage } from '@/lib/api/client';

const CAMPUSES = ['Soesdyke', 'Diamond', 'Crane', 'Lusignan'];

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
    <main className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-brand-800 p-12 text-white lg:flex">
        <p className="text-2xl font-bold tracking-tight">Camille&apos;s Academy</p>
        <div>
          <h2 className="max-w-md text-4xl font-bold leading-tight tracking-tight">Your classes, tests and results in one place.</h2>
          <p className="mt-4 max-w-md text-lg text-brand-100">For students, teachers and parents at all four campuses.</p>
        </div>
        <ul className="grid grid-cols-2 border-t border-white/25 text-brand-100">
          {CAMPUSES.map((campus) => (
            <li key={campus} className="border-b border-white/15 py-2.5 odd:pr-4">
              {campus}
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6">
            <p className="mb-6 text-xl font-bold tracking-tight text-ink lg:hidden">Camille&apos;s Academy</p>
            <h1 className="text-2xl font-bold tracking-tight text-ink">Log in</h1>
            <p className="text-slate-600">Use the email or user ID your campus gave you.</p>
          </div>

          <form onSubmit={submit} className="space-y-4 rounded-lg border border-rule bg-white p-6">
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
                  autoFocus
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
                    className={`${controlClass} pr-11`}
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShow((value) => !value)}
                    className="absolute inset-y-0 right-0 rounded-r-lg px-3 text-slate-500 transition-colors hover:text-slate-800"
                    aria-label={show ? 'Hide password' : 'Show password'}
                    title={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </Field>

            <Button type="submit" className="w-full" loading={busy}>
              Log in
            </Button>
            <p className="text-sm text-slate-600">Can&apos;t log in? Ask your campus administrator to reset your password.</p>
          </form>
        </div>
      </section>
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
