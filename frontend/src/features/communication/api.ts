import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { Announcement, AnnouncementAudience, Notifications, Role } from '@/lib/api/types';

export const communicationKeys = {
  all: ['communication'] as const,
  announcements: ['communication', 'announcements'] as const,
  managed: ['communication', 'managed'] as const,
  notifications: ['communication', 'notifications'] as const,
};

export function useAnnouncements() {
  return useQuery({ queryKey: communicationKeys.announcements, queryFn: async () => (await api<Announcement[]>('/announcements')).data });
}

export function useManagedAnnouncements(enabled: boolean) {
  return useQuery({
    queryKey: communicationKeys.managed,
    queryFn: async () => (await api<Announcement[]>('/announcements/managed')).data,
    enabled,
  });
}

/** Refreshed every minute so the bell picks up new notifications while a page stays open. */
export function useNotifications() {
  return useQuery({
    queryKey: communicationKeys.notifications,
    queryFn: async () => (await api<Notifications>('/me/notifications')).data,
    refetchInterval: 60_000,
  });
}

export interface AnnouncementInput {
  title: string;
  body: string;
  audience: AnnouncementAudience;
  classId?: number;
  campusId?: number;
  roles?: Role[];
}

export const postAnnouncement = async (input: AnnouncementInput) => (await api<Announcement>('/announcements', { method: 'POST', body: input })).data;

export const updateAnnouncement = async (id: number, changes: Partial<Pick<Announcement, 'title' | 'body' | 'status'>>) =>
  (await api<Announcement>(`/announcements/${id}`, { method: 'PATCH', body: changes })).data;

export const removeAnnouncement = async (id: number) => {
  await api(`/announcements/${id}`, { method: 'DELETE' });
};

export const markAnnouncementRead = async (id: number) => {
  await api(`/announcements/${id}/read`, { method: 'POST' });
};

export const markNotificationsRead = async (ids?: number[]) => {
  await api('/me/notifications/read', { method: 'POST', body: ids ? { ids } : {} });
};
