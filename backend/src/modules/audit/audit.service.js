/**
 * AuditLogService (Design Spec 3.2.2). Other components record entries through `record()`,
 * passing their open transaction so the change and its audit entry commit together.
 * Entries are append-only: there is no update or delete path, and database triggers block
 * both (see the settings_and_audit migration).
 */
import { db } from '../../db/knex.js';
import { paginate } from '../../lib/pagination.js';
import { scopeToAdminCampuses } from '../access/scope.service.js';

export const AUDIT_EVENTS = Object.freeze({
  LOGIN_SUCCEEDED: 'AUTH_LOGIN_SUCCEEDED',
  LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  LOGOUT: 'AUTH_LOGOUT',
  SESSION_EXPIRED: 'AUTH_SESSION_EXPIRED',
  PASSWORD_CHANGED: 'AUTH_PASSWORD_CHANGED',
  ACCESS_DENIED: 'ACCESS_DENIED',
  USER_CREATED: 'USER_CREATED',
  USER_UPDATED: 'USER_UPDATED',
  USER_ROLE_CHANGED: 'USER_ROLE_CHANGED',
  USER_CAMPUS_CHANGED: 'USER_CAMPUS_CHANGED',
  USER_STATUS_CHANGED: 'USER_STATUS_CHANGED',
  USER_PASSWORD_RESET: 'USER_PASSWORD_RESET',
  CAMPUS_ACCESS_GRANTED: 'CAMPUS_ACCESS_GRANTED',
  CAMPUS_ACCESS_REVOKED: 'CAMPUS_ACCESS_REVOKED',
  GUARDIAN_LINK_CREATED: 'GUARDIAN_LINK_CREATED',
  GUARDIAN_LINK_UPDATED: 'GUARDIAN_LINK_UPDATED',
  CLASS_CREATED: 'CLASS_CREATED',
  CLASS_UPDATED: 'CLASS_UPDATED',
  CLASS_ARCHIVED: 'CLASS_ARCHIVED',
  ENROLLMENTS_CREATED: 'ENROLLMENTS_CREATED',
  ENROLLMENT_UPDATED: 'ENROLLMENT_UPDATED',
  SETTINGS_UPDATED: 'SETTINGS_UPDATED',
  ASSESSMENT_CREATED: 'ASSESSMENT_CREATED',
  ASSESSMENT_UPDATED: 'ASSESSMENT_UPDATED',
  ASSESSMENT_PUBLISHED: 'ASSESSMENT_PUBLISHED',
  ASSESSMENT_CLOSED: 'ASSESSMENT_CLOSED',
  ASSESSMENT_EXCEPTION_GRANTED: 'ASSESSMENT_EXCEPTION_GRANTED',
  GRADE_CREATED: 'GRADE_CREATED',
  GRADE_CHANGED: 'GRADE_CHANGED',
  GRADES_PUBLISHED: 'GRADES_PUBLISHED',
});

function toJson(value) {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

/**
 * @param {import('knex').Knex | import('knex').Knex.Transaction} conn
 * @param {{ actorId?: number|null, eventType: string, recordType?: string, recordId?: string|number,
 *           campusId?: number|null, oldValue?: unknown, newValue?: unknown, ip?: string|null }} entry
 */
export async function record(conn, entry) {
  await conn('audit_logs').insert({
    actor_id: entry.actorId ?? null,
    event_type: entry.eventType,
    record_type: entry.recordType ?? null,
    record_id: entry.recordId == null ? null : String(entry.recordId),
    campus_id: entry.campusId ?? null,
    old_value: toJson(entry.oldValue),
    new_value: toJson(entry.newValue),
    ip: entry.ip ?? null,
  });
}

function parseJson(value) {
  if (value == null) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}

function toAuditEntry(row) {
  return {
    id: Number(row.id),
    eventType: row.event_type,
    actor: row.actor_id ? { id: row.actor_id, userCode: row.actor_user_code, name: row.actor_name } : null,
    recordType: row.record_type,
    recordId: row.record_id,
    campusId: row.campus_id,
    oldValue: parseJson(row.old_value),
    newValue: parseJson(row.new_value),
    ip: row.ip,
    createdAt: row.created_at,
  };
}

/**
 * Searches the audit log. Campus administrators only see entries tied to their campuses;
 * academy-wide administrators see everything, including system-level entries.
 */
export function search(actor, filters) {
  const query = db('audit_logs')
    .select('audit_logs.*', 'actor.user_code as actor_user_code', 'actor.name as actor_name')
    .leftJoin('users as actor', 'actor.id', 'audit_logs.actor_id');
  scopeToAdminCampuses(query, actor, 'audit_logs.campus_id');
  if (filters.from) query.where('audit_logs.created_at', '>=', filters.from);
  if (filters.to) query.where('audit_logs.created_at', '<=', filters.to);
  if (filters.actorId) query.where('audit_logs.actor_id', filters.actorId);
  if (filters.eventType) query.where('audit_logs.event_type', filters.eventType);
  if (filters.recordType) query.where('audit_logs.record_type', filters.recordType);
  if (filters.recordId) query.where('audit_logs.record_id', String(filters.recordId));
  if (filters.campusId) query.where('audit_logs.campus_id', filters.campusId);
  return paginate(query, filters, {
    orderBy: [
      { column: 'audit_logs.created_at', order: 'desc' },
      { column: 'audit_logs.id', order: 'desc' },
    ],
    map: toAuditEntry,
  });
}
