import { Badge } from '@/components/ui/Feedback';
import type { SubmissionStatus } from '@/lib/contracts/assignments';

const LABEL: Record<SubmissionStatus, { text: string; tone: 'gray' | 'green' | 'amber' | 'red' }> = {
  pending: { text: 'Pending', tone: 'gray' },
  submitted: { text: 'Submitted', tone: 'green' },
  late: { text: 'Late', tone: 'amber' },
  missing: { text: 'Missing', tone: 'red' },
};

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const { text, tone } = LABEL[status];
  return <Badge tone={tone}>{text}</Badge>;
}
