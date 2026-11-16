import { assertCanViewStudent, getAuthorizedClass } from '../modules/access/scope.service.js';

/**
 * Route-level wrappers around the ScopeGuard for teammates' routes, e.g.
 *
 *   router.get('/classes/:classId/assignments',
 *     authorize('assignments:read'),
 *     requireClassAccess('view', 'classId'),
 *     controller.list);   // req.scoped.class is the authorised class
 *
 * Modes: 'manage' (campus admins), 'teach' (+ assigned teacher), 'view' (+ enrolled students).
 * Run `validate()` first if the parameter needs coercion; raw string ids are accepted too.
 */
export function requireClassAccess(mode, param = 'classId') {
  return async function requireClass(req, _res, next) {
    const classId = Number(req.valid?.params?.[param] ?? req.params[param]);
    req.scoped = { ...req.scoped, class: await getAuthorizedClass(req.user, classId, mode) };
    next();
  };
}

/** Allows the student, their campus admins, their teachers and verified guardians. */
export function requireStudentAccess(param = 'studentId') {
  return async function requireStudent(req, _res, next) {
    const studentId = Number(req.valid?.params?.[param] ?? req.params[param]);
    await assertCanViewStudent(req.user, studentId);
    next();
  };
}
