import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type {
  ActivitySummary,
  AdminOverview,
  AuditEntry,
  Campus,
  ClassSummary,
  GuardianLink,
  PageMeta,
  RosterEntry,
  Setting,
  User,
} from '@/lib/api/types';

type Query = Record<string, string | number | undefined>;

/** A paginated list: items plus the page metadata. Keeps the previous page on screen while the next loads. */
function usePaged<T>(key: string, path: string, query: Query, enabled = true) {
  return useQuery({
    queryKey: ['admin', key, query],
    queryFn: async () => {
      const { data, meta } = await api<T[]>(path, { query });
      return { items: data, meta: meta as PageMeta | undefined };
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}

export const ADMIN_KEY = ['admin'] as const;

// ---- Overview ----

export function useCampuses(enabled = true) {
  return useQuery({ queryKey: ['admin', 'campuses'], queryFn: async () => (await api<Campus[]>('/campuses')).data, enabled });
}

export function useAdminOverview(enabled: boolean) {
  return useQuery({ queryKey: ['admin', 'overview'], queryFn: async () => (await api<AdminOverview>('/admin/overview')).data, enabled });
}

export function useActivity() {
  return useQuery({ queryKey: ['admin', 'activity'], queryFn: async () => (await api<ActivitySummary>('/admin/activity')).data });
}

export interface CampusOverview {
  campus: { id: number; code: string; name: string };
  counts: Campus['counts'];
  teachers: User[];
  classes: ClassSummary[];
}

export function useCampusOverview(id: number | null) {
  return useQuery({
    queryKey: ['admin', 'campus', id],
    queryFn: async () => (await api<CampusOverview>(`/campuses/${id}/overview`)).data,
    enabled: id !== null,
  });
}

// ---- Users ----

export interface UserFilters {
  role?: string;
  campusId?: string;
  status?: string;
  q?: string;
  page: number;
  pageSize?: number;
}

export function useUsers(filters: UserFilters, enabled = true) {
  return usePaged<User>('users', '/users', { ...filters }, enabled);
}

export interface UserBody {
  name?: string;
  email?: string;
  role?: string;
  campusId?: number;
  status?: 'active' | 'inactive';
  academyWide?: boolean;
  temporaryPassword?: string;
}

export async function createUser(body: UserBody & { name: string; email: string; role: string; campusId: number }) {
  return (await api<{ user: User; temporaryPassword: string }>('/users', { method: 'POST', body })).data;
}

export async function updateUser(id: number, body: UserBody) {
  return (await api<User>(`/users/${id}`, { method: 'PATCH', body })).data;
}

export async function resetPassword(id: number) {
  return (await api<{ temporaryPassword: string }>(`/users/${id}/reset-password`, { method: 'POST', body: {} })).data;
}

// ---- Classes and enrolment ----

export interface ClassFilters {
  campusId?: string;
  status?: string;
  q?: string;
  page: number;
  pageSize?: number;
}

export function useAdminClasses(filters: ClassFilters, enabled = true) {
  return usePaged<ClassSummary>('classes', '/classes', { ...filters }, enabled);
}

export interface ClassBody {
  campusId?: number;
  teacherId?: number;
  code?: string;
  name?: string;
  subject?: string;
  academicPeriod?: string;
}

export async function createClass(body: Required<ClassBody>) {
  return (await api<ClassSummary>('/classes', { method: 'POST', body })).data;
}

export async function updateClass(id: number, body: ClassBody) {
  return (await api<ClassSummary>(`/classes/${id}`, { method: 'PATCH', body })).data;
}

export async function archiveClass(id: number) {
  return (await api<ClassSummary>(`/classes/${id}/archive`, { method: 'POST', body: {} })).data;
}

export function useRoster(classId: number | null) {
  return useQuery({
    queryKey: ['admin', 'roster', classId],
    queryFn: async () => (await api<RosterEntry[]>(`/classes/${classId}/students`, { query: { status: 'all' } })).data,
    enabled: classId !== null,
  });
}

export interface EnrolResult {
  classId: number;
  enrolled: { enrollmentId: number; studentId: number }[];
  skipped: { studentId: number; reason: string }[];
}

export async function enrolStudents(classId: number, studentIds: number[]) {
  return (await api<EnrolResult>('/enrollments', { method: 'POST', body: { classId, studentIds } })).data;
}

export async function setEnrollmentStatus(id: number, status: 'active' | 'withdrawn') {
  return (await api(`/enrollments/${id}`, { method: 'PATCH', body: { status } })).data;
}

// ---- Guardian links ----

export function useGuardianLinks(filters: { status?: string; page: number }) {
  return usePaged<GuardianLink>('links', '/parent-links', { ...filters });
}

export async function createGuardianLink(guardianId: number, studentId: number) {
  return (await api<GuardianLink>('/parent-links', { method: 'POST', body: { guardianId, studentId } })).data;
}

export async function setGuardianLinkStatus(id: number, status: 'verified' | 'removed') {
  return (await api<GuardianLink>(`/parent-links/${id}`, { method: 'PATCH', body: { status } })).data;
}

// ---- Settings and audit ----

export function useSettings() {
  return useQuery({ queryKey: ['admin', 'settings'], queryFn: async () => (await api<Setting[]>('/admin/settings')).data });
}

export async function saveSettings(values: Record<string, number>) {
  return (await api<Setting[]>('/admin/settings', { method: 'PUT', body: values })).data;
}

export interface AuditFilters {
  from?: string;
  to?: string;
  eventType?: string;
  recordType?: string;
  page: number;
}

export function useAuditLogs(filters: AuditFilters) {
  return usePaged<AuditEntry>('audit', '/admin/audit-logs', { ...filters });
}

export const AUDIT_EVENT_TYPES = [
  'AUTH_LOGIN_SUCCEEDED',
  'AUTH_LOGIN_FAILED',
  'AUTH_LOGOUT',
  'AUTH_SESSION_EXPIRED',
  'AUTH_PASSWORD_CHANGED',
  'ACCESS_DENIED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_ROLE_CHANGED',
  'USER_CAMPUS_CHANGED',
  'USER_STATUS_CHANGED',
  'USER_PASSWORD_RESET',
  'CAMPUS_ACCESS_GRANTED',
  'CAMPUS_ACCESS_REVOKED',
  'GUARDIAN_LINK_CREATED',
  'GUARDIAN_LINK_UPDATED',
  'CLASS_CREATED',
  'CLASS_UPDATED',
  'CLASS_ARCHIVED',
  'ENROLLMENTS_CREATED',
  'ENROLLMENT_UPDATED',
  'SETTINGS_UPDATED',
  'ASSESSMENT_CREATED',
  'ASSESSMENT_UPDATED',
  'ASSESSMENT_PUBLISHED',
  'ASSESSMENT_CLOSED',
  'ASSESSMENT_EXCEPTION_GRANTED',
  'GRADE_CREATED',
  'GRADE_CHANGED',
  'GRADES_PUBLISHED',
];
