import { ROLES } from './roles.js';

const { ADMIN, TEACHER, STUDENT, PARENT } = ROLES;

/**
 * Role-based access control policy: the single place that says which roles may call which
 * kind of endpoint. Routes reference these names through `authorize('<name>')`.
 *
 * Role checks answer "may this kind of user do this at all?". Whether a specific record is
 * theirs (campus, class, child) is answered afterwards by the ScopeGuard (scope.service.js).
 *
 * `academyWide: true` additionally requires a four-campus administrator.
 *
 * Teammates adding new endpoints should add their permission names here.
 */
export const PERMISSIONS = Object.freeze({
  // Component 2 - users, campuses and administration
  'users:read': { roles: [ADMIN] },
  'users:manage': { roles: [ADMIN] },
  'campusAccess:read': { roles: [ADMIN] },
  'campusAccess:manage': { roles: [ADMIN], academyWide: true },
  'campuses:read': { roles: [ADMIN] },
  'admin:overview': { roles: [ADMIN], academyWide: true },
  'admin:activity': { roles: [ADMIN] },
  'settings:read': { roles: [ADMIN] },
  'settings:manage': { roles: [ADMIN], academyWide: true },
  'audit:read': { roles: [ADMIN] },
  'parentLinks:read': { roles: [ADMIN, PARENT] },
  'parentLinks:manage': { roles: [ADMIN] },

  // Component 3 - classes and enrolment
  'classes:list': { roles: [ADMIN] },
  'classes:view': { roles: [ADMIN, TEACHER, STUDENT] },
  'classes:manage': { roles: [ADMIN] },
  'classes:roster': { roles: [ADMIN, TEACHER] },
  'enrollments:read': { roles: [ADMIN] },
  'enrollments:manage': { roles: [ADMIN] },
  'me:classes': { roles: [TEACHER, STUDENT] },

  // Component 5 - assessment engine
  'assessments:read': { roles: [ADMIN, TEACHER] },
  'assessments:manage': { roles: [TEACHER] },
  'me:assessments': { roles: [STUDENT] },
  'attempts:take': { roles: [STUDENT] },
  'attempts:read': { roles: [ADMIN, TEACHER, STUDENT] },

  // Component 4 - resources
  'resources:read': { roles: [ADMIN, TEACHER, STUDENT] },
  'resources:manage': { roles: [TEACHER] },

  // Component 6 - assignments
  'assignments:read': { roles: [ADMIN, TEACHER, STUDENT] },
  'assignments:manage': { roles: [TEACHER] },
  'assignments:submit': { roles: [STUDENT] },

  // Component 7 - grading and the gradebook
  'grading:read': { roles: [ADMIN, TEACHER] },
  'grading:manage': { roles: [TEACHER] },
  'me:grades': { roles: [STUDENT] },
  'results:read': { roles: [ADMIN, TEACHER, PARENT] },
  'reports:generate': { roles: [ADMIN, TEACHER, STUDENT, PARENT] },

  // Component 8 - announcements and notifications
  'announcements:read': { roles: [ADMIN, TEACHER, STUDENT, PARENT] },
  'announcements:manage': { roles: [ADMIN, TEACHER] },
});

export function hasPermission(user, permissionName) {
  const permission = PERMISSIONS[permissionName];
  if (!permission || !user) return false;
  if (!permission.roles.includes(user.role)) return false;
  if (permission.academyWide && !(user.role === ADMIN && user.academyWide)) return false;
  return true;
}
