import { db } from '../../db/knex.js';
import { SAVE_GRACE_MS } from './attempt.rules.js';

export function findRawById(id, conn = db, { forUpdate = false } = {}) {
  const query = conn('attempts').where({ id }).first();
  return forUpdate ? query.forUpdate() : query;
}

export function findOpen(testId, studentId, conn = db) {
  return conn('attempts').where({ test_id: testId, student_id: studentId, status: 'in_progress' }).first();
}

export async function countForStudent(testId, studentId, conn = db) {
  const row = await conn('attempts').where({ test_id: testId, student_id: studentId }).count('* as count').first();
  return Number(row.count);
}

export async function insert(values, conn = db) {
  const [id] = await conn('attempts').insert({ ...values, question_order: JSON.stringify(values.question_order) });
  return id;
}

export function update(id, values, conn = db) {
  return conn('attempts').where({ id }).update(values);
}

/** Attempts still marked in progress whose deadline (plus grace) has passed. */
export function findExpiredOpen({ testId, studentId } = {}, conn = db, now = new Date()) {
  const query = conn('attempts')
    .where({ status: 'in_progress' })
    .where('deadline_at', '<', new Date(now.getTime() - SAVE_GRACE_MS))
    .forUpdate();
  if (testId) query.where({ test_id: testId });
  if (studentId) query.where({ student_id: studentId });
  return query;
}

export function findOpenForTest(testId, conn = db) {
  return conn('attempts').where({ test_id: testId, status: 'in_progress' }).forUpdate();
}

/** Every attempt at a test, with the student's name, oldest first per student. */
export function listForTest(testId, conn = db) {
  return conn('attempts')
    .join('users', 'users.id', 'attempts.student_id')
    .where('attempts.test_id', testId)
    .orderBy([{ column: 'attempts.student_id' }, { column: 'attempts.attempt_number' }])
    .select('attempts.*', 'users.name as student_name', 'users.user_code as student_code');
}

/** One student's attempts at several tests (for their own test list). */
export function listForStudent(studentId, testIds, conn = db) {
  if (testIds.length === 0) return Promise.resolve([]);
  return conn('attempts')
    .where({ student_id: studentId })
    .whereIn('test_id', testIds)
    .orderBy([{ column: 'test_id' }, { column: 'attempt_number' }]);
}

export function responsesFor(attemptId, conn = db) {
  return conn('responses').where({ attempt_id: attemptId });
}

export async function saveResponses(attemptId, answers, conn = db) {
  if (answers.length === 0) return;
  const now = new Date();
  await conn('responses')
    .insert(
      answers.map(({ questionId, answer }) => ({
        attempt_id: attemptId,
        question_id: questionId,
        answer: answer == null ? null : JSON.stringify(answer),
        saved_at: now,
      })),
    )
    .onConflict(['attempt_id', 'question_id'])
    .merge(['answer', 'saved_at']);
}

// mysql2 normally parses JSON columns, but a string can still arrive (e.g. from raw queries).
export function parseJson(value) {
  if (value == null) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}

export function findException(testId, studentId, conn = db) {
  return conn('assessment_exceptions').where({ test_id: testId, student_id: studentId }).first();
}

export function listExceptions(testId, conn = db) {
  return conn('assessment_exceptions').where({ test_id: testId });
}

export function exceptionsForStudent(studentId, testIds, conn = db) {
  if (testIds.length === 0) return Promise.resolve([]);
  return conn('assessment_exceptions').where({ student_id: studentId }).whereIn('test_id', testIds);
}

export async function upsertException(values, conn = db) {
  await conn('assessment_exceptions')
    .insert(values)
    .onConflict(['test_id', 'student_id'])
    .merge(['opens_at', 'closes_at', 'extra_attempts', 'reason', 'granted_by', 'updated_at']);
  return findException(values.test_id, values.student_id, conn);
}

export function toException(row) {
  return {
    studentId: row.student_id,
    opensAt: row.opens_at ?? null,
    closesAt: row.closes_at ?? null,
    extraAttempts: row.extra_attempts,
    reason: row.reason,
    grantedBy: row.granted_by,
    updatedAt: row.updated_at,
  };
}
