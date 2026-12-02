'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { TextField } from '@/components/ui/Form';
import { Card, PageHeader } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { errorMessage } from '@/lib/api/client';
import type { Setting } from '@/lib/api/types';
import { ADMIN_KEY, saveSettings, useSettings } from './api';

const LABEL: Record<Setting['key'], string> = {
  sessionTimeoutMinutes: 'Session timeout (minutes)',
  uploadMaxSizeMb: 'Maximum upload size (MB)',
  defaultAttemptLimit: 'Default test attempts',
};

function SettingsForm({ settings, canEdit }: { settings: Setting[]; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(settings.map((s) => [s.key, String(s.value)])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    const changed: Record<string, number> = {};
    for (const setting of settings) {
      const raw = values[setting.key];
      const value = Number(raw);
      if (raw.trim() === '' || !Number.isInteger(value) || value < setting.min || value > setting.max) {
        found[setting.key] = `Enter a whole number from ${setting.min} to ${setting.max}.`;
      } else if (value !== setting.value) {
        changed[setting.key] = value;
      }
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (Object.keys(changed).length === 0) {
      messages.notify('info', 'Nothing has changed.');
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await saveSettings(changed);
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      messages.success('Settings saved.');
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Card className="max-w-2xl space-y-5 p-5">
        {!canEdit && <Alert tone="info">Only an academy-wide administrator can change these settings.</Alert>}
        {failure && <Alert tone="error">{failure}</Alert>}
        {settings.map((setting) => (
          <TextField
            key={setting.key}
            label={LABEL[setting.key] ?? setting.key}
            type="number"
            min={setting.min}
            max={setting.max}
            value={values[setting.key]}
            disabled={!canEdit}
            onChange={(e) => setValues((current) => ({ ...current, [setting.key]: e.target.value }))}
            error={errors[setting.key]}
            hint={`${setting.description} Default ${setting.default}; allowed ${setting.min} to ${setting.max}.`}
          />
        ))}
        {canEdit && (
          <div className="flex justify-end">
            <Button type="submit" loading={busy}>
              Save settings
            </Button>
          </div>
        )}
      </Card>
    </form>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  const query = useSettings();
  return (
    <>
      <PageHeader title="Settings" description="Academy-wide limits." crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Settings' }]} />
      <QueryBoundary query={query}>{(settings) => <SettingsForm settings={settings} canEdit={Boolean(user?.academyWide)} />}</QueryBoundary>
    </>
  );
}
