/**
 * AuthService (Design Spec 3.2.1): login, logout, session validation and password changes.
 *
 * A session is a row in `sessions` plus a signed JWT (in an httpOnly cookie) that names it.
 * The JWT proves the cookie was issued by this server; the row lets the server end a session
 * at any time (logout, password change, deactivation) and enforces the idle timeout.
 * The user's role and status are re-read on every request, so administrator changes apply
 * immediately.
 */
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env.js';
import { db } from '../../db/knex.js';
import { ConflictError, UnauthenticatedError, ValidationError } from '../../lib/errors.js';
import { burnVerifyTime, hashPassword, needsRehash, verifyPassword } from '../../lib/password.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import { getSetting } from '../admin/settings.service.js';
import * as campusAccessModel from '../users/campusAccess.model.js';
import * as userModel from '../users/user.model.js';
import * as sessionModel from './session.model.js';

const JWT_ALGORITHM = 'HS256';
const JWT_ISSUER = 'camilles-academy-lms';
/** Write `last_seen_at` at most this often per session to keep requests cheap. */
const TOUCH_INTERVAL_MS = 60_000;

export class InvalidCredentialsError extends UnauthenticatedError {
  constructor() {
    super('INVALID_CREDENTIALS', 'Invalid login details.');
  }
}

function signSessionToken(sessionId, userId, expiresAt) {
  return jwt.sign({ sid: sessionId }, config.auth.jwtSecret, {
    algorithm: JWT_ALGORITHM,
    issuer: JWT_ISSUER,
    subject: String(userId),
    expiresIn: Math.max(1, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  });
}

function verifySessionToken(token) {
  try {
    return jwt.verify(token, config.auth.jwtSecret, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
    });
  } catch {
    return null;
  }
}

/** Loads the request user: public fields plus active cross-campus grants. */
export async function loadAuthUser(userId, conn = db) {
  const row = await userModel.findById(userId, conn);
  if (!row) return null;
  const grants = await campusAccessModel.activeGrantsForUser(userId, conn);
  return {
    ...userModel.toUser(row),
    campusAccess: grants.map((grant) => ({ campusId: grant.campus_id, accessRole: grant.access_role })),
  };
}

export async function login({ identifier, password, ip, userAgent }) {
  const row = await userModel.findCredentialsByIdentifier(identifier);
  let failure = null;
  if (!row) {
    await burnVerifyTime(password);
    failure = 'unknown_account';
  } else if (!(await verifyPassword(row.password_hash, password))) {
    failure = 'bad_password';
  } else if (row.status !== 'active') {
    failure = 'inactive_account';
  }

  if (failure) {
    await recordAudit(db, {
      actorId: row?.id ?? null,
      eventType: AUDIT_EVENTS.LOGIN_FAILED,
      recordType: 'user',
      recordId: row?.id ?? null,
      campusId: row?.campus_id ?? null,
      newValue: { identifier: identifier.slice(0, 254), reason: failure },
      ip,
    });
    // Same response in every case so the API never reveals whether an account exists.
    throw new InvalidCredentialsError();
  }

  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + config.auth.sessionMaxAgeHours * 3_600_000);

  await db.transaction(async (trx) => {
    const updates = { last_login_at: trx.fn.now(3) };
    if (needsRehash(row.password_hash)) {
      updates.password_hash = await hashPassword(password);
    }
    await trx('users').where({ id: row.id }).update(updates);
    await sessionModel.insert(
      {
        id: sessionId,
        user_id: row.id,
        expires_at: expiresAt,
        ip,
        user_agent: userAgent ? userAgent.slice(0, 255) : null,
      },
      trx,
    );
    await recordAudit(trx, {
      actorId: row.id,
      eventType: AUDIT_EVENTS.LOGIN_SUCCEEDED,
      recordType: 'session',
      recordId: sessionId,
      campusId: row.campus_id,
      ip,
    });
  });

  return {
    token: signSessionToken(sessionId, row.id, expiresAt),
    user: await loadAuthUser(row.id),
    idleTimeoutMinutes: await getSetting('sessionTimeoutMinutes'),
  };
}

/**
 * Validates a session token. Returns `{ user, session, idleTimeoutMinutes }` or throws 401.
 * Expired idle sessions are revoked as a side effect.
 */
export async function resolveSession(token, { ip } = {}) {
  const claims = token ? verifySessionToken(token) : null;
  if (!claims?.sid) throw new UnauthenticatedError();

  const session = await sessionModel.findById(claims.sid);
  if (!session || session.revoked_at || String(session.user_id) !== claims.sub) {
    throw new UnauthenticatedError();
  }

  const now = Date.now();
  const idleTimeoutMinutes = await getSetting('sessionTimeoutMinutes');
  const lastSeen = new Date(session.last_seen_at).getTime();
  const idleExpired = now - lastSeen > idleTimeoutMinutes * 60_000;
  if (idleExpired || new Date(session.expires_at).getTime() <= now) {
    const revoked = await sessionModel.revoke(session.id, 'expired');
    if (revoked) {
      await recordAudit(db, {
        actorId: session.user_id,
        eventType: AUDIT_EVENTS.SESSION_EXPIRED,
        recordType: 'session',
        recordId: session.id,
        ip,
      });
    }
    throw new UnauthenticatedError('SESSION_EXPIRED', 'Your session has expired. Please sign in again.');
  }

  const user = await loadAuthUser(session.user_id);
  if (!user || user.status !== 'active') {
    await sessionModel.revoke(session.id, 'account_inactive');
    throw new UnauthenticatedError();
  }

  if (now - lastSeen > TOUCH_INTERVAL_MS) {
    await sessionModel.touch(session.id);
  }

  return { user, session, idleTimeoutMinutes };
}

export async function logout({ user, session, ip }) {
  await db.transaction(async (trx) => {
    await sessionModel.revoke(session.id, 'logout', trx);
    await recordAudit(trx, {
      actorId: user.id,
      eventType: AUDIT_EVENTS.LOGOUT,
      recordType: 'session',
      recordId: session.id,
      campusId: user.campusId,
      ip,
    });
  });
}

/** Changes the caller's password and ends all of their other sessions. */
export async function changePassword({ user, session, currentPassword, newPassword, ip }) {
  const { password_hash: currentHash } = await userModel.findPasswordHash(user.id);
  if (!(await verifyPassword(currentHash, currentPassword))) {
    throw new ValidationError([{ path: 'currentPassword', message: 'Current password is incorrect.' }]);
  }
  if (currentPassword === newPassword) {
    throw new ConflictError('PASSWORD_UNCHANGED', 'The new password must be different from the current one.');
  }
  const newHash = await hashPassword(newPassword);
  await db.transaction(async (trx) => {
    await userModel.update(user.id, { password_hash: newHash, must_change_password: false }, trx);
    await sessionModel.revokeAllForUser(user.id, 'password_changed', { exceptId: session.id, conn: trx });
    await recordAudit(trx, {
      actorId: user.id,
      eventType: AUDIT_EVENTS.PASSWORD_CHANGED,
      recordType: 'user',
      recordId: user.id,
      campusId: user.campusId,
      ip,
    });
  });
}
