import { EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';

export default function ParentPlaceholder() {
  return (
    <>
      <PageHeader title="Parent / guardian dashboard" />
      <EmptyState title="Coming soon">The parent and guardian screens are being built.</EmptyState>
    </>
  );
}
