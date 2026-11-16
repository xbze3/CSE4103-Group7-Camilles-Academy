import { ForbiddenError } from '../lib/errors.js';
import { resolveSession } from '../modules/auth/auth.service.js';
import { readSessionCookie, setSessionCookie } from '../modules/auth/cookies.js';

/**
 * `authenticate` (Design Spec 3.2.1.2): is the user logged in?
 * Sets `req.user` and `req.session`, and renews the session cookie while the user is active.
 *
 * Users holding a temporary password must change it before anything else, so by default the
 * middleware rejects them with PASSWORD_CHANGE_REQUIRED. The few endpoints that must stay
 * reachable (me, logout, change-password) pass `{ allowPendingPasswordChange: true }`.
 */
export function authenticate({ allowPendingPasswordChange = false } = {}) {
  return async function authenticateRequest(req, res, next) {
    const { user, session, idleTimeoutMinutes } = await resolveSession(readSessionCookie(req), { ip: req.ip });
    req.user = user;
    req.session = session;
    setSessionCookie(res, readSessionCookie(req), idleTimeoutMinutes);

    if (user.mustChangePassword && !allowPendingPasswordChange) {
      throw new ForbiddenError(
        'You must change your temporary password before continuing.',
        'PASSWORD_CHANGE_REQUIRED',
      );
    }
    next();
  };
}
