export const ROLES = Object.freeze({
  ADMIN: 'admin',
  TEACHER: 'teacher',
  STUDENT: 'student',
  PARENT: 'parent',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

/** Three-letter role segment of a user code, e.g. DIA-STU-26-0042. */
export const ROLE_CODES = Object.freeze({
  admin: 'ADM',
  teacher: 'TEA',
  student: 'STU',
  parent: 'PAR',
});

/** Where the frontend should send each role after login (REQ-10). */
export const DASHBOARD_PATHS = Object.freeze({
  admin: '/admin',
  teacher: '/teacher',
  student: '/student',
  parent: '/parent',
});
