'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Megaphone } from 'lucide-react';
import { useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert, Badge, EmptyState, Skeleton } from '@/components/ui/Feedback';
import { CheckboxField, SelectField, TextAreaField, TextField } from '@/components/ui/Form';
import { Card, CardHeader } from '@/components/ui/Layout';
import { useMessages } from '@/components/Messages';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAdminClasses, useCampuses } from '@/features/admin/api';
import { useMyClasses } from '@/features/classes/api';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/api/client';
import type { Announcement, AnnouncementAudience, Role } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { communicationKeys, markAnnouncementRead, postAnnouncement, removeAnnouncement, updateAnnouncement, useAnnouncements, useManagedAnnouncements } from './api';

const ROLE_LABEL: Record<Role, string> = { student: 'Students', parent: 'Parents', teacher: 'Teachers', admin: 'Administrators' };

function audienceLabel(item: Announcement): string {
  if (item.audience === 'class') return item.class ? item.class.name : 'A class';
  const who = (item.roles ?? []).map((role) => ROLE_LABEL[role]).join(', ');
  return item.audience === 'campus' ? `${who}, ${item.campus?.name ?? ''} campus` : `${who}, all campuses`;
}

/** One announcement. It starts closed, and opening an unread one marks it read (REQ-122). */
function AnnouncementItem({ item }: { item: Announcement }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const toggle = () => {
    setOpen((value) => !value);
    if (!item.read) {
      void markAnnouncementRead(item.id).then(() => queryClient.invalidateQueries({ queryKey: communicationKeys.announcements }));
    }
  };
  return (
    <li className={cn('border-l-4 px-4 py-3', item.read ? 'border-transparent' : 'border-marker')}>
      <button type="button" onClick={toggle} aria-expanded={open} className="block w-full text-left">
        <span className="flex items-baseline justify-between gap-3">
          <span className={cn('text-ink', item.read ? 'font-medium' : 'font-bold')}>{item.title}</span>
          {!item.read && <span className="shrink-0 text-xs font-bold text-ink">New</span>}
        </span>
        <span className="block text-sm text-slate-600">
          {item.author.name}, {audienceLabel(item)}, {formatDateTime(item.publishedAt)}
        </span>
      </button>
      {open && <p className="mt-2 max-w-prose whitespace-pre-line text-ink">{item.body}</p>}
    </li>
  );
}

/** The latest announcements on a dashboard (REQ-118). */
export function AnnouncementsPanel() {
  const query = useAnnouncements();
  const items = query.data ?? [];
  const unread = items.filter((item) => !item.read).length;
  return (
    <Card>
      <CardHeader
        title="Announcements"
        action={
          <span className="flex items-center gap-2">
            {unread > 0 && <Badge tone="amber">{unread} new</Badge>}
            <Link href="/announcements" className="text-sm font-bold text-brand-700 underline-offset-2 hover:underline">
              See all
            </Link>
          </span>
        }
      />
      {query.isPending ? (
        <div className="p-4">
          <Skeleton className="h-10 w-full" />
        </div>
      ) : items.length === 0 ? (
        <p className="p-5 text-sm text-slate-600">No announcements yet.</p>
      ) : (
        <ul className="divide-y divide-rule">
          {items.slice(0, 4).map((item) => (
            <AnnouncementItem key={item.id} item={item} />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Everyone reads here; teachers and administrators also post and manage (REQ-115 to 120). */
export function AnnouncementsPage() {
  const { user } = useAuth();
  const canPost = user?.role === 'teacher' || user?.role === 'admin';
  const query = useAnnouncements();
  return (
    <div className={cn('grid gap-6', canPost ? 'lg:grid-cols-[minmax(0,1fr)_24rem]' : 'max-w-3xl')}>
      <section className="min-w-0">
        <QueryBoundary query={query}>
          {(items) =>
            items.length === 0 ? (
              <EmptyState icon={Megaphone} title="No announcements">
                Announcements from your teachers and campus appear here.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-rule rounded-lg border border-rule bg-white">
                {items.map((item) => (
                  <AnnouncementItem key={item.id} item={item} />
                ))}
              </ul>
            )
          }
        </QueryBoundary>
      </section>
      {canPost && (
        <aside className="space-y-6">
          <ComposeAnnouncement />
          <ManageAnnouncements />
        </aside>
      )}
    </div>
  );
}

function ComposeAnnouncement() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const messages = useMessages();
  const classes = useMyClasses('active', !isAdmin);
  const adminClasses = useAdminClasses({ page: 1, pageSize: 100, status: 'active' }, isAdmin);
  const classList = isAdmin ? (adminClasses.data?.items ?? []) : (classes.data ?? []);
  const campuses = useCampuses(isAdmin);
  const [audience, setAudience] = useState<AnnouncementAudience>('class');
  const [classId, setClassId] = useState('');
  const [campusId, setCampusId] = useState('');
  const [roles, setRoles] = useState<Role[]>(['student', 'parent']);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleRole = (role: Role) => setRoles((current) => (current.includes(role) ? current.filter((item) => item !== role) : [...current, role]));

  const post = async () => {
    setBusy(true);
    setError(null);
    try {
      await postAnnouncement({
        title: title.trim(),
        body: body.trim(),
        audience,
        ...(audience === 'class' ? { classId: Number(classId) } : { roles }),
        ...(audience === 'campus' ? { campusId: Number(campusId) } : {}),
      });
      messages.success('Announcement posted.');
      setTitle('');
      setBody('');
      void queryClient.invalidateQueries({ queryKey: communicationKeys.all });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const ready = title.trim() && body.trim() && (audience === 'class' ? classId : roles.length > 0 && (audience === 'academy' || campusId));

  return (
    <Card>
      <CardHeader title="New announcement" />
      <div className="space-y-4 p-5">
        {error && <Alert tone="error">{error}</Alert>}
        {isAdmin && (
          <SelectField label="Who it is for" value={audience} onChange={(event) => setAudience(event.target.value as AnnouncementAudience)}>
            <option value="class">One class</option>
            <option value="campus">A campus</option>
            {user?.academyWide && <option value="academy">Every campus</option>}
          </SelectField>
        )}
        {audience === 'class' && (
          <SelectField label="Class" value={classId} onChange={(event) => setClassId(event.target.value)}>
            <option value="">Choose a class</option>
            {classList.map((item) => (
              <option key={item.id} value={item.id}>
                {isAdmin ? `${item.campus.name}, ` : ''}
                {item.name} ({item.code})
              </option>
            ))}
          </SelectField>
        )}
        {audience === 'campus' && (
          <SelectField label="Campus" value={campusId} onChange={(event) => setCampusId(event.target.value)}>
            <option value="">Choose a campus</option>
            {(campuses.data ?? []).map((campus) => (
              <option key={campus.id} value={campus.id}>
                {campus.name}
              </option>
            ))}
          </SelectField>
        )}
        {audience !== 'class' && (
          <fieldset>
            <legend className="mb-1 text-sm font-bold text-ink">Seen by</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['student', 'parent', 'teacher', 'admin'] as Role[]).map((role) => (
                <CheckboxField key={role} label={ROLE_LABEL[role]} checked={roles.includes(role)} onChange={() => toggleRole(role)} />
              ))}
            </div>
          </fieldset>
        )}
        <TextField label="Title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
        <TextAreaField label="Message" required rows={4} maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} />
        <Button className="w-full" onClick={() => void post()} loading={busy} disabled={!ready}>
          Post announcement
        </Button>
      </div>
    </Card>
  );
}

function ManageAnnouncements() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const messages = useMessages();
  const query = useManagedAnnouncements(true);
  const [removing, setRemoving] = useState<Announcement | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: communicationKeys.all });

  const setStatus = async (item: Announcement, status: Announcement['status']) => {
    try {
      await updateAnnouncement(item.id, { status });
      messages.success(status === 'archived' ? 'Announcement archived.' : 'Announcement published again.');
      void refresh();
    } catch (failure) {
      messages.error(errorMessage(failure));
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await removeAnnouncement(removing.id);
      messages.success('Announcement removed.');
      void refresh();
    } catch (failure) {
      messages.error(errorMessage(failure));
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Card>
      <CardHeader title={user?.role === 'admin' ? 'Manage announcements' : 'Posted by you'} />
      {(query.data ?? []).length === 0 ? (
        <p className="p-5 text-sm text-slate-600">
          {user?.role === 'admin'
            ? 'Announcements on your campuses appear here, where you can archive or remove them.'
            : 'Announcements you post appear here, where you can archive or remove them.'}
        </p>
      ) : (
        <ul className="divide-y divide-rule">
          {(query.data ?? []).map((item) => (
            <li key={item.id} className="px-4 py-3">
              <p className="font-bold text-ink">{item.title}</p>
              <p className="text-sm text-slate-600">
                {audienceLabel(item)}, {item.status === 'archived' ? 'archived' : 'published'}
              </p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => void setStatus(item, item.status === 'archived' ? 'published' : 'archived')}>
                  {item.status === 'archived' ? 'Publish again' : 'Archive'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoving(item)}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Confirm
        open={removing !== null}
        title="Remove this announcement?"
        confirmLabel="Remove"
        danger
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      >
        <p>Nobody will see it any more. The record is kept for the school&apos;s history.</p>
      </Confirm>
    </Card>
  );
}
