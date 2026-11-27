import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { AssessmentRules } from '../../src/modules/assessments/assessment.rules.js';
import { createAssessmentBody } from '../../src/modules/assessments/assessment.schemas.js';
import { toQuestion, toQuestionRow } from '../../src/modules/assessments/question.model.js';

const NOW = new Date('2026-12-01T12:00:00Z');
const minutes = (count) => new Date(NOW.getTime() + count * 60_000);

const VALID_QUESTIONS = [
  {
    type: 'multiple_choice',
    maxMarks: 2,
    options: [
      { id: 1, text: '3', correct: false },
      { id: 2, text: '4', correct: true },
    ],
  },
  { type: 'true_false', maxMarks: 1, correctAnswer: true },
  { type: 'short_answer', maxMarks: 2 },
];

function rules(test = {}, questions = VALID_QUESTIONS) {
  return new AssessmentRules(
    {
      status: 'published',
      opens_at: minutes(-10),
      closes_at: minutes(60),
      time_limit_minutes: 20,
      attempt_limit: 1,
      ...test,
    },
    questions,
  );
}

describe('availability (REQ-55, REQ-56)', () => {
  test('follows the status and the schedule', () => {
    assert.equal(rules({ status: 'draft' }).availability(NOW), null);
    assert.equal(rules({ opens_at: minutes(5) }).availability(NOW), 'upcoming');
    assert.equal(rules().availability(NOW), 'open');
    assert.equal(rules({ closes_at: minutes(-1) }).availability(NOW), 'closed');
    assert.equal(rules({ status: 'closed' }).availability(NOW), 'closed');
  });
});

describe('publishing checks (Design Spec 3.2.5.3)', () => {
  test('a complete test has no problems and sums its marks', () => {
    const complete = rules({ status: 'draft' });
    assert.deepEqual(complete.publishProblems(NOW), []);
    assert.equal(complete.totalMarks, 5);
  });

  test('reports every problem together', () => {
    const incomplete = rules({ status: 'draft', opens_at: null, closes_at: null }, [
      { type: 'multiple_choice', maxMarks: 2, options: [{ id: 1, text: 'only', correct: false }] },
      { type: 'true_false', maxMarks: 1, correctAnswer: null },
      { type: 'short_answer', maxMarks: null },
    ]);
    assert.deepEqual(
      incomplete.publishProblems(NOW).map((problem) => problem.path),
      ['opensAt', 'closesAt', 'questions.0.options', 'questions.0.options', 'questions.1.correctAnswer', 'questions.2.maxMarks'],
    );
  });

  test('needs questions, a future closing date and a time limit that fits the window', () => {
    assert.deepEqual(rules({}, []).publishProblems(NOW).map((p) => p.path), ['questions']);
    const ended = rules({ opens_at: minutes(-60), closes_at: minutes(-1) });
    assert.deepEqual(ended.publishProblems(NOW).map((p) => p.path), ['closesAt']);
    assert.deepEqual(rules({ closes_at: minutes(-20) }).publishProblems(NOW).map((p) => p.path), ['closesAt', 'closesAt']);
    assert.deepEqual(rules({ time_limit_minutes: 120 }).publishProblems(NOW).map((p) => p.path), ['timeLimitMinutes']);
  });
});

describe('editing rules (REQ-57)', () => {
  test('a closed test cannot change at all', () => {
    assert.throws(() => rules({ status: 'closed' }).assertCanChange({ title: 'x' }, NOW), { code: 'ASSESSMENT_CLOSED' });
  });

  test('questions and the opening date are fixed once the test opens', () => {
    assert.throws(() => rules().assertCanChange({ questions: [] }, NOW), { code: 'ASSESSMENT_OPENED' });
    assert.throws(() => rules().assertCanChange({ opensAt: minutes(5) }, NOW), { code: 'ASSESSMENT_OPENED' });
    assert.doesNotThrow(() => rules().assertCanChange({ title: 'x', closesAt: minutes(90) }, NOW));
    assert.doesNotThrow(() => rules({ opens_at: minutes(5) }).assertCanChange({ questions: [] }, NOW));
    assert.doesNotThrow(() => rules({ status: 'draft' }).assertCanChange({ questions: [] }, NOW));
  });
});

describe('question storage', () => {
  test('answer keys survive a round trip through a database row', () => {
    const input = [
      { type: 'multiple_choice', prompt: '2 + 2', maxMarks: 2, options: [{ text: '3' }, { text: '4', correct: true }] },
      { type: 'true_false', prompt: 'Zero is even.', maxMarks: 1, correctAnswer: false },
      { type: 'short_answer', prompt: 'Why?' },
    ];
    const stored = input.map((question, index) => ({ id: index + 10, ...toQuestionRow(7, question, index) }));
    assert.deepEqual(stored.map(toQuestion), [
      {
        id: 10,
        position: 1,
        type: 'multiple_choice',
        prompt: '2 + 2',
        maxMarks: 2,
        options: [
          { id: 1, text: '3', correct: false },
          { id: 2, text: '4', correct: true },
        ],
      },
      { id: 11, position: 2, type: 'true_false', prompt: 'Zero is even.', maxMarks: 1, correctAnswer: false },
      { id: 12, position: 3, type: 'short_answer', prompt: 'Why?', maxMarks: null },
    ]);
  });
});

describe('input validation', () => {
  const base = { classId: 1, title: 'Quiz' };

  test('marks go in steps of 0.5 and question types are fixed', () => {
    const ok = createAssessmentBody.safeParse({ ...base, questions: [{ type: 'short_answer', prompt: 'Why?', maxMarks: 1.5 }] });
    assert.equal(ok.success, true);
    const badMarks = createAssessmentBody.safeParse({ ...base, questions: [{ type: 'short_answer', prompt: 'Why?', maxMarks: 0.3 }] });
    assert.equal(badMarks.success, false);
    const badType = createAssessmentBody.safeParse({ ...base, questions: [{ type: 'essay', prompt: 'Why?' }] });
    assert.equal(badType.success, false);
  });

  test('dates need a time zone offset', () => {
    assert.equal(createAssessmentBody.safeParse({ ...base, closesAt: '2026-12-01T09:00:00-04:00' }).success, true);
    assert.equal(createAssessmentBody.safeParse({ ...base, closesAt: '2026-12-01T09:00:00' }).success, false);
  });
});
