'use client';

import { PageHeader } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { ReportsPage } from '@/features/reports/ReportsPage';

export default function Page() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader
        title="Reports"
        description="Academic performance reports from the gradebook. Preview a report, then download it as a PDF."
        crumbs={[{ label: 'Dashboard', href: `/${user.role}` }, { label: 'Reports' }]}
      />
      <ReportsPage />
    </>
  );
}
