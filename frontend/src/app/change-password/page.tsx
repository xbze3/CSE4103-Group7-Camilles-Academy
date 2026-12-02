'use client';

import { KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Alert, LoadingBlock } from '@/components/ui/Feedback';
import { TextField } from '@/components/ui/Form';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardFor } from '@/features/auth/nav';
import { api, errorMessage } from '@/lib/api/client';

export default function ChangePasswordPage() {
  const { status, user, refresh, logout } = useAuth();
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status, router]);

  if (status !== 'authenticated' || !user) return <LoadingBlock />;

  const forced = user.mustChangePassword;
  const mismatch = confirm.length > 0 && confirm !== next ? 'The two passwords do not match.' : null;
  const tooShort = next.length > 0 && next.length < 8 ? 'Use at least 8 characters.' : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || mismatch || tooShort) return;
    setError(null);
    setBusy(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } });
      await refresh();
      router.replace(dashboardFor(user.role));
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-b from-brand-50 to-slate-100 px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 fade-in rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <KeyRound className="size-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Change your password</h1>
            <p className="text-sm text-slate-600">{forced ? 'You must choose a new password before you continue.' : 'Choose a new password.'}</p>
          </div>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <TextField label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={tooShort} hint="At least 8 characters." required />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch} required />
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={() => void logout()}>
            Log out
          </Button>
          <Button type="submit" loading={busy} disabled={Boolean(mismatch || tooShort) || !current || !next || !confirm}>
            Save password
          </Button>
        </div>
      </form>
    </main>
  );
}
