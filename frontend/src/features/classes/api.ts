import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { ClassSummary, RosterEntry } from '@/lib/api/types';

export const classKeys = {
  mine: (status: string) => ['classes', 'mine', status] as const,
  one: (id: number) => ['classes', id] as const,
  students: (id: number) => ['classes', id, 'students'] as const,
};

export function useMyClasses(status: 'active' | 'archived' | 'all' = 'active', enabled = true) {
  return useQuery({
    queryKey: classKeys.mine(status),
    queryFn: async () => (await api<ClassSummary[]>('/me/classes', { query: { status } })).data,
    enabled,
  });
}

export function useClass(id: number) {
  return useQuery({
    queryKey: classKeys.one(id),
    queryFn: async () => (await api<ClassSummary>(`/classes/${id}`)).data,
    enabled: Number.isFinite(id),
  });
}

export function useClassStudents(id: number, enabled = true) {
  return useQuery({
    queryKey: classKeys.students(id),
    queryFn: async () => (await api<RosterEntry[]>(`/classes/${id}/students`)).data,
    enabled: enabled && Number.isFinite(id),
  });
}
