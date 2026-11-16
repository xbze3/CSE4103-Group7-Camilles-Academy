import { db } from '../db/knex.js';
import { AppError, ForbiddenError, ScopeDeniedError } from '../lib/errors.js';
import { AUDIT_EVENTS, record as recordAudit } from '../modules/audit/audit.service.js';

function send(res, req, status, code, message, details) {
  const error = { code, message, requestId: req.id };
  if (details !== undefined) error.details = details;
  res.status(status).json({ error });
}

/** Denied access is recorded in the audit log (Design Spec 3.2.1.2). */
async function auditDenial(req, error) {
  try {
    await recordAudit(db, {
      actorId: req.user?.id ?? null,
      eventType: AUDIT_EVENTS.ACCESS_DENIED,
      recordType: 'request',
      campusId: req.user?.campusId ?? null,
      newValue: { method: req.method, path: req.originalUrl.slice(0, 500), code: error.code },
      ip: req.ip ?? null,
    });
  } catch (auditError) {
    console.error('Failed to record ACCESS_DENIED audit entry', auditError);
  }
}

export function notFoundHandler(req) {
  throw new AppError(404, 'ROUTE_NOT_FOUND', `No endpoint matches ${req.method} ${req.path}.`);
}

/**
 * Converts every error into the single error shape. Unexpected errors are logged on the
 * server and reported to the client without technical details (SRS 5.4).
 */
// Express recognises error handlers by their four parameters, so `_next` must stay.
export async function errorHandler(error, req, res, _next) {
  if (error instanceof AppError) {
    if (error instanceof ForbiddenError || error instanceof ScopeDeniedError) {
      await auditDenial(req, error);
    }
    return send(res, req, error.status, error.code, error.message, error.details);
  }
  if (error?.type === 'entity.parse.failed') {
    return send(res, req, 400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (error?.type === 'entity.too.large') {
    return send(res, req, 413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  }
  if (error?.code === 'ER_DUP_ENTRY') {
    return send(res, req, 409, 'CONFLICT', 'A record with the same unique value already exists.');
  }
  console.error(`[${req.id}] Unhandled error on ${req.method} ${req.originalUrl}`, error);
  return send(res, req, 500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}
