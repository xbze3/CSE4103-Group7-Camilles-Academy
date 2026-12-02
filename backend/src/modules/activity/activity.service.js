/**
 * Activity record (SRS F18, REQ-123, 124, 130). Components call `record()` inside the same
 * transaction as the action it describes. Entries are never changed or removed.
 *
 * Categories are kept apart on purpose (REQ-130): `platform_usage` (for example opening a
 * resource) is never presented as proof of learning; `assessment_participation` covers test
 * attempts and assignment submissions.
 */
import { db } from '../../db/knex.js';

export const ACTIVITY = Object.freeze({
  ATTEMPT_STARTED: { category: 'assessment_participation', eventType: 'ATTEMPT_STARTED', recordType: 'attempt' },
  ATTEMPT_SUBMITTED: { category: 'assessment_participation', eventType: 'ATTEMPT_SUBMITTED', recordType: 'attempt' },
  ATTEMPT_TIME_EXPIRED: { category: 'assessment_participation', eventType: 'ATTEMPT_TIME_EXPIRED', recordType: 'attempt' },
  ATTEMPT_CLOSED_BY_TEACHER: {
    category: 'assessment_participation',
    eventType: 'ATTEMPT_CLOSED_BY_TEACHER',
    recordType: 'attempt',
  },
  ASSIGNMENT_SUBMITTED: {
    category: 'assessment_participation',
    eventType: 'ASSIGNMENT_SUBMITTED',
    recordType: 'assignment_submission',
  },
  RESOURCE_OPENED: { category: 'platform_usage', eventType: 'RESOURCE_OPENED', recordType: 'resource' },
});

/**
 * @param conn  open transaction (or the pool)
 * @param kind  one of ACTIVITY
 * @param entry { studentId, classId, recordId, at? }
 */
export async function record(conn, kind, { studentId, classId, recordId, at }) {
  await conn('activity_events').insert({
    student_id: studentId,
    class_id: classId,
    category: kind.category,
    event_type: kind.eventType,
    record_type: kind.recordType,
    record_id: recordId,
    ...(at ? { created_at: at } : {}),
  });
}

/** Events for one record, oldest first (used by attempt reviews and tests). */
export function forRecord(recordType, recordId, conn = db) {
  return conn('activity_events')
    .where({ record_type: recordType, record_id: recordId })
    .orderBy([{ column: 'created_at' }, { column: 'id' }])
    .select('event_type', 'category', 'created_at');
}
