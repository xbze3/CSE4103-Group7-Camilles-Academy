import { EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/Layout';

export default function AdminPlaceholder() {
  return (
    <>
      <PageHeader title="Administrator dashboard" />
      <EmptyState title="Coming soon">The administrator screens are being built.</EmptyState>
    </>
  );
}
