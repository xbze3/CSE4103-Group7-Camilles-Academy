import { describe, expect, it } from 'vitest';
import { canAccess, dashboardFor, navFor } from './nav';

describe('role navigation', () => {
  it('sends each role to its own dashboard', () => {
    expect(dashboardFor('teacher')).toBe('/teacher');
    expect(dashboardFor('parent')).toBe('/parent');
  });

  it('blocks a role from another role dashboard', () => {
    expect(canAccess('student', '/teacher')).toBe(false);
    expect(canAccess('student', '/admin/users')).toBe(false);
    expect(canAccess('teacher', '/teacher')).toBe(true);
    expect(canAccess('admin', '/admin/audit')).toBe(true);
  });

  it('limits shared routes to the roles that use them', () => {
    expect(canAccess('student', '/classes/3')).toBe(true);
    expect(canAccess('admin', '/classes/3')).toBe(false);
    expect(canAccess('parent', '/classes')).toBe(false);
    expect(canAccess('teacher', '/grades')).toBe(false);
    expect(canAccess('student', '/grades')).toBe(true);
    expect(canAccess('parent', '/parent/children/12')).toBe(true);
  });

  it('only lists built screens in the menu, starting with the dashboard', () => {
    for (const role of ['admin', 'teacher', 'student', 'parent'] as const) {
      const items = navFor(role);
      expect(items[0].href).toBe(dashboardFor(role));
      expect(items.every((item) => canAccess(role, item.href))).toBe(true);
    }
  });
});

describe('reports and announcements', () => {
  it('lets teachers and administrators open reports, but not students or parents', () => {
    expect(canAccess('teacher', '/reports')).toBe(true);
    expect(canAccess('admin', '/reports')).toBe(true);
    expect(canAccess('student', '/reports')).toBe(false);
    expect(canAccess('parent', '/reports')).toBe(false);
  });

  it('gives every role the announcements page', () => {
    for (const role of ['admin', 'teacher', 'student', 'parent'] as const) {
      expect(canAccess(role, '/announcements')).toBe(true);
      expect(navFor(role).some((item) => item.href === '/announcements')).toBe(true);
    }
  });
});
