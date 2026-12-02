import { db } from '../../db/knex.js';
import { AssessmentRules } from './assessment.rules.js';

/** Tests joined with their class, plus question count and total marks for list views. */
export function baseQuery(conn = db) {
  return conn('tests')
    .select(
      'tests.*',
      'subject_classes.code as class_code',
      'subject_classes.name as class_name',
      'subject_classes.campus_id as class_campus_id',
      conn('questions').count('*').whereRaw('questions.test_id = tests.id').as('question_count'),
      conn('questions').sum('max_marks').whereRaw('questions.test_id = tests.id').as('total_marks'),
    )
    .join('subject_classes', 'subject_classes.id', 'tests.class_id');
}

/** Teacher and administrator view of a `baseQuery` row, without questions. */
export function toAssessment(row, now = new Date()) {
  return {
    ...toStudentAssessment(row, now),
    status: row.status,
    publishedAt: row.published_at ?? null,
    closedAt: row.closed_at ?? null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** What a student sees in their list: timing and size only, never questions or answers. */
export function toStudentAssessment(row, now = new Date()) {
  return {
    id: row.id,
    title: row.title,
    instructions: row.instructions ?? null,
    class: { id: row.class_id, code: row.class_code, name: row.class_name, campusId: row.class_campus_id },
    timeLimitMinutes: row.time_limit_minutes ?? null,
    attemptLimit: row.attempt_limit,
    shuffleQuestions: Boolean(row.shuffle_questions),
    opensAt: row.opens_at ?? null,
    closesAt: row.closes_at ?? null,
    availability: new AssessmentRules(row).availability(now),
    questionCount: Number(row.question_count),
    // mysql2 returns DECIMAL sums as strings, and SUM over no rows is NULL.
    totalMarks: Number(row.total_marks ?? 0),
  };
}

export function findById(id, conn = db) {
  return baseQuery(conn).where('tests.id', id).first();
}

/** Bare row (no joins), optionally locked for the rest of a transaction. */
export function findRawById(id, conn = db, { forUpdate = false } = {}) {
  const query = conn('tests').where({ id }).first();
  return forUpdate ? query.forUpdate() : query;
}

export async function insert(values, conn = db) {
  const [id] = await conn('tests').insert(values);
  return id;
}

export function update(id, values, conn = db) {
  return conn('tests')
    .where({ id })
    .update({ ...values, updated_at: conn.fn.now(3) });
}
