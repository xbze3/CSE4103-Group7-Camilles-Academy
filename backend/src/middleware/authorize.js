import { ForbiddenError } from '../lib/errors.js';
import { PERMISSIONS, hasPermission } from '../modules/access/permissions.js';

/**
 * `authorize` (Design Spec 3.2.1.2): does the user's role allow this action?
 * The permission must exist in permissions.js; a typo fails at startup, not at request time.
 */
export function authorize(permissionName) {
  if (!PERMISSIONS[permissionName]) {
    throw new Error(`Unknown permission "${permissionName}". Add it to modules/access/permissions.js.`);
  }
  return function authorizeRequest(req, _res, next) {
    if (!hasPermission(req.user, permissionName)) {
      throw new ForbiddenError();
    }
    next();
  };
}
