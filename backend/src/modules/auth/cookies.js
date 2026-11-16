import { config } from '../../config/env.js';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: 'lax',
    path: '/',
  };
}

/** The cookie lives as long as the idle timeout and is renewed on every authenticated request. */
export function setSessionCookie(res, token, idleTimeoutMinutes) {
  res.cookie(config.auth.cookieName, token, { ...cookieOptions(), maxAge: idleTimeoutMinutes * 60_000 });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.auth.cookieName, cookieOptions());
}

export function readSessionCookie(req) {
  return req.cookies?.[config.auth.cookieName];
}
