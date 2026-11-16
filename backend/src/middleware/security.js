import crypto from 'node:crypto';
import { ForbiddenError } from '../lib/errors.js';

/** Tags each request with an id that is echoed in error responses and server logs. */
export function requestId(req, res, next) {
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cross-site request forgery guard for cookie-based sessions. Browsers always send an
 * Origin header on cross-site state-changing requests; reject those from origins that are
 * neither this server nor an allowed frontend. Non-browser clients send no Origin.
 */
export function originCheck(allowedOrigins) {
  const allowed = new Set(allowedOrigins);
  return function checkOrigin(req, _res, next) {
    const origin = req.get('origin');
    if (SAFE_METHODS.has(req.method) || !origin) return next();
    const sameOrigin = origin === `${req.protocol}://${req.get('host')}`;
    if (!sameOrigin && !allowed.has(origin)) {
      throw new ForbiddenError('Requests from this origin are not allowed.', 'ORIGIN_NOT_ALLOWED');
    }
    next();
  };
}
