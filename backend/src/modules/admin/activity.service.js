/**
 * System activity summary for institutional monitoring (REQ-148, Administrator Dashboard).
 * Built from the audit log and the live sessions, limited to the caller's campuses.
 */
import { db } from '../../db/knex.js';
import { assertCanAdministerCampus, scopeToAdminCampuses } from '../access/scope.service.js';
import { AUDIT_EVENTS } from '../audit/audit.service.js';
import { getSetting } from './settings.service.js';

const DEFAULT_PERIOD_MS = 7 * 86_400_000;

export async function summarize(actor, { from, to, campusId }) {
  if (campusId) assertCanAdministerCampus(actor, campusId);
  const end = to ?? new Date();
  const start = from ?? new Date(end.getTime() - DEFAULT_PERIOD_MS);

  const scoped = (query, column) => {
    scopeToAdminCampuses(query, actor, column);
    if (campusId) query.where(column, campusId);
    return query;
  };

  const events = scoped(db('audit_logs').whereBetween('audit_logs.created_at', [start, end]), 'audit_logs.campus_id');
  const now = Date.now();
  const idleCutoff = new Date(now - (await getSetting('sessionTimeoutMinutes')) * 60_000);
  const sessions = scoped(
    db('sessions')
      .join('users', 'users.id', 'sessions.user_id')
      .whereNull('sessions.revoked_at')
      .where('sessions.expires_at', '>', new Date(now))
      .where('sessions.last_seen_at', '>', idleCutoff),
    'users.campus_id',
  );

  const [byType, signedInUsers, activeSessions] = await Promise.all([
    events.clone().select('event_type').count({ total: '*' }).groupBy('event_type').orderBy('event_type'),
    events.clone().where('event_type', AUDIT_EVENTS.LOGIN_SUCCEEDED).countDistinct({ total: 'actor_id' }).first(),
    sessions.countDistinct({ users: 'sessions.user_id' }).count({ sessions: '*' }).first(),
  ]);

  const counts = Object.fromEntries(byType.map((row) => [row.event_type, Number(row.total)]));
  return {
    from: start,
    to: end,
    campusId: campusId ?? null,
    signIns: {
      succeeded: counts[AUDIT_EVENTS.LOGIN_SUCCEEDED] ?? 0,
      failed: counts[AUDIT_EVENTS.LOGIN_FAILED] ?? 0,
      distinctUsers: Number(signedInUsers.total),
    },
    accessDenied: counts[AUDIT_EVENTS.ACCESS_DENIED] ?? 0,
    activeSessions: Number(activeSessions.sessions),
    activeUsers: Number(activeSessions.users),
    events: byType.map((row) => ({ eventType: row.event_type, count: Number(row.total) })),
  };
}
