'use client';

import { PageHeader } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { AnnouncementsPage } from '@/features/communication/Announcements';

export default function Page() {
  const { user } = useAuth();
  if (!user) return null;
  const posts = user.role === 'teacher' || user.role === 'admin';
  return (
    <>
      <PageHeader
        title="Announcements"
        description={posts ? 'Notices for your classes and campuses. New ones are marked until you open them.' : 'Notices from your teachers and campus. New ones are marked until you open them.'}
        crumbs={[{ label: 'Dashboard', href: `/${user.role}` }, { label: 'Announcements' }]}
      />
      <AnnouncementsPage />
    </>
  );
}
