'use client';

import { Alert } from '@/components/ui/Feedback';
import { useIsDemo, type DemoArea } from '@/lib/fallback';

const LABEL: Record<DemoArea, string> = {
  resources: 'The resources service is not available yet.',
  assignments: 'The assignments service is not available yet.',
};

/** Shown whenever a screen is running on sample data, so nobody mistakes it for saved records. */
export function DemoNotice({ area }: { area: DemoArea }) {
  const demo = useIsDemo(area);
  if (!demo) return null;
  return (
    <Alert tone="warning" title="Demo data" className="mb-4">
      {LABEL[area]} This screen shows sample data, and anything you change is kept only until you refresh the page.
    </Alert>
  );
}
