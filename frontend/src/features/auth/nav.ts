import {
  BookOpen,
  Building2,
  ClipboardList,
  GraduationCap,
  History,
  LayoutDashboard,
  Link2,
  School,
  Settings,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/lib/api/types';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export function dashboardFor(role: Role): string {
  return `/${role}`;
}

const ROLE_PREFIXES = new Set<string>(['admin', 'teacher', 'student', 'parent']);

// Screens shared by several roles. Anything not listed here is left to its own page.
const SHARED_ROUTES: Record<string, Role[]> = {
  classes: ['teacher', 'student'],
  assessments: ['teacher', 'student'],
  attempts: ['teacher', 'student'],
  assignments: ['teacher', 'student'],
  grades: ['student'],
};

/** May this role open this path? Pages still check the API's own answer for each record. */
export function canAccess(role: Role, pathname: string): boolean {
  const first = pathname.split('/').filter(Boolean)[0];
  if (!first) return true;
  if (ROLE_PREFIXES.has(first)) return first === role;
  const shared = SHARED_ROUTES[first];
  return shared ? shared.includes(role) : true;
}

// Table 4-1 of the Design Specifications, limited to screens that exist.
const NAV: Record<Role, NavItem[]> = {
  student: [
    { label: 'Dashboard', href: '/student', icon: LayoutDashboard },
    { label: 'My Classes', href: '/classes', icon: BookOpen },
    { label: 'Assessments', href: '/assessments', icon: ClipboardList },
    { label: 'My Grades', href: '/grades', icon: GraduationCap },
  ],
  teacher: [
    { label: 'Dashboard', href: '/teacher', icon: LayoutDashboard },
    { label: 'My Classes', href: '/classes', icon: BookOpen },
    { label: 'Assessments', href: '/assessments', icon: ClipboardList },
  ],
  admin: [
    { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { label: 'Users', href: '/admin/users', icon: Users },
    { label: 'Campuses', href: '/admin/campuses', icon: Building2 },
    { label: 'Subject Classes', href: '/admin/classes', icon: School },
    { label: 'Enrollments', href: '/admin/enrollments', icon: UserCheck },
    { label: 'Guardian Links', href: '/admin/guardian-links', icon: Link2 },
    { label: 'Audit Logs', href: '/admin/audit', icon: History },
    { label: 'Settings', href: '/admin/settings', icon: Settings },
  ],
  parent: [{ label: 'Dashboard', href: '/parent', icon: LayoutDashboard }],
};

export function navFor(role: Role): NavItem[] {
  return NAV[role];
}
