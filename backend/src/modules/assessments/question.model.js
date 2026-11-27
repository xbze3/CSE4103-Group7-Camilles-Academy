import { db } from '../../db/knex.js';

/** A test's questions in teacher (API) shape, in order. Includes the answer keys. */
export async function findByTestId(testId, conn = db) {
  const rows = await conn('questions').where({ test_id: testId }).orderBy('position');
  return rows.map(toQuestion);
}

/**
 * Replaces all of a test's questions. Only safe before the test opens, because attempts
 * reference question ids; the service checks this with AssessmentRules.assertCanChange.
 */
export async function replaceForTest(testId, questions, conn = db) {
  await conn('questions').where({ test_id: testId }).del();
  if (questions.length > 0) {
    await conn('questions').insert(questions.map((question, index) => toQuestionRow(testId, question, index)));
  }
}

/** Teacher view of a question row, answer key included. Never send this to students. */
export function toQuestion(row) {
  const question = {
    id: row.id,
    position: row.position,
    type: row.question_type,
    prompt: row.prompt,
    // mysql2 returns DECIMAL columns as strings.
    maxMarks: row.max_marks == null ? null : Number(row.max_marks),
  };
  const key = parseJson(row.answer_key);
  if (row.question_type === 'multiple_choice') {
    const correct = new Set(key?.optionIds ?? []);
    question.options = parseJson(row.options).map((option) => ({ ...option, correct: correct.has(option.id) }));
  }
  if (row.question_type === 'true_false') question.correctAnswer = key?.value ?? null;
  return question;
}

/** API question -> `questions` row. Multiple-choice option ids are 1-based positions. */
export function toQuestionRow(testId, question, index) {
  const row = {
    test_id: testId,
    position: index + 1,
    question_type: question.type,
    prompt: question.prompt,
    max_marks: question.maxMarks ?? null,
    options: null,
    answer_key: null,
  };
  if (question.type === 'multiple_choice') {
    const options = question.options.map((option, position) => ({ id: position + 1, text: option.text }));
    const optionIds = question.options.flatMap((option, position) => (option.correct ? [position + 1] : []));
    row.options = JSON.stringify(options);
    row.answer_key = JSON.stringify({ optionIds });
  }
  if (question.type === 'true_false' && question.correctAnswer != null) {
    row.answer_key = JSON.stringify({ value: question.correctAnswer });
  }
  return row;
}

// mysql2 normally parses JSON columns, but a string can still arrive (e.g. from raw queries).
function parseJson(value) {
  if (value == null) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}
