'use client';

import { BookOpen, ClipboardCheck, Eye, EyeOff, FileText, GraduationCap, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlClass, Field } from '@/components/ui/Form';
import { Alert } from '@/components/ui/Feedback';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardFor } from '@/features/auth/nav';
import { errorMessage } from '@/lib/api/client';

const FEATURES = [
  { icon: BookOpen, text: 'Class resources, notes and links in one place' },
  { icon: FileText, text: 'Assignments with clear deadlines and feedback' },
  { icon: ClipboardCheck, text: 'Online tests set by your teachers' },
  { icon: ShieldCheck, text: 'Private to your campus, classes and family' },
];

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
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="banner-pattern relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30">
            <GraduationCap className="size-6" aria-hidden />
          </span>
          <span className="text-xl font-semibold">Camille&apos;s Academy</span>
        </div>
        <div>
          <h2 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">Everything for your classes, in one place.</h2>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-blue-50">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/25">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-blue-100">Soesdyke · Diamond · Crane · Lusignan</p>
      </aside>

      <section className="flex items-center justify-center bg-linear-to-b from-brand-50 to-slate-100 px-4 py-10 lg:bg-none lg:bg-white">
        <div className="fade-in w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center lg:items-start lg:text-left">
            <span className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lift lg:hidden">
              <GraduationCap className="size-8" aria-hidden />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Camille&apos;s Academy</h1>
            <p className="text-sm text-slate-600">Sign in to your learning platform</p>
          </div>

          <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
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
            <p className="text-center text-xs text-slate-500">Can&apos;t sign in? Ask your campus administrator.</p>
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
