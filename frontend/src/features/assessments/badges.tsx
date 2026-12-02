import { Badge } from '@/components/ui/Feedback';
import type { AssessmentStatus, Availability } from '@/lib/api/types';

export function StatusBadge({ status }: { status: AssessmentStatus }) {
  if (status === 'draft') return <Badge tone="gray">Draft</Badge>;
  if (status === 'published') return <Badge tone="green">Published</Badge>;
  return <Badge tone="red">Closed</Badge>;
}

export function AvailabilityBadge({ availability }: { availability: Availability | null }) {
  if (availability === 'open') return <Badge tone="green">Open</Badge>;
  if (availability === 'upcoming') return <Badge tone="blue">Upcoming</Badge>;
  if (availability === 'closed') return <Badge tone="gray">Closed</Badge>;
  return null;
}
