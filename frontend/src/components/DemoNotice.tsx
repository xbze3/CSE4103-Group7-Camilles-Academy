'use client';

import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { resetDemoFlags, useDemoReports, useIsDemo, type DemoArea } from '@/lib/fallback';

const LABEL: Record<DemoArea, string> = {
  resources: 'The resources service is not available yet.',
  assignments: 'The assignments service is not available yet.',
};

/**
 * Shown whenever a screen is running on sample data, so nobody mistakes it for saved records.
 * It also lists what the real backend answered for each endpoint, to help with debugging.
 */
export function DemoNotice({ area }: { area: DemoArea }) {
  const demo = useIsDemo(area);
  const reports = useDemoReports(area);
  const queryClient = useQueryClient();
  if (!demo) return null;

  const backendNowAnswers = reports.some((report) => report.ok);

  function recheck() {
    resetDemoFlags();
    void queryClient.invalidateQueries({ queryKey: [area] });
  }

  return (
    <Alert tone="warning" title="Demo data" className="mb-4">
      <p>
        {LABEL[area]} This screen shows sample data, and anything you change is kept only until you refresh the page.
      </p>
      {backendNowAnswers && <p className="mt-1 font-medium">The backend now answers some of these endpoints. Check the backend again to switch to real data.</p>}
      {reports.length > 0 && (
        <details open className="mt-2">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide">What the backend answered</summary>
          <ul className="mt-1 space-y-1.5">
            {reports.map((report) => (
              <li key={report.endpoint} className="rounded bg-white/60 px-2 py-1 font-mono text-xs leading-snug">
                <span className="font-semibold">{report.endpoint}</span>
                {' → '}
                <span className={report.ok ? 'font-semibold text-green-800' : 'font-semibold text-red-800'}>
                  {report.status} {report.code}
                </span>
                <span className="block font-sans text-sm">{report.message}</span>
                {report.requestId && <span className="text-slate-600">request id {report.requestId}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <Button variant="secondary" size="sm" className="mt-2" onClick={recheck}>
        <RefreshCw className="size-3.5" aria-hidden /> Check the backend again
      </Button>
    </Alert>
  );
}
