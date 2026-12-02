import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  AttemptWindow,
  SAVE_GRACE_MS,
  answerValue,
  assertAcceptsAnswers,
  buildQuestionOrder,
  isExpired,
  normaliseAnswer,
} from '../../src/modules/assessments/attempt.rules.js';

const NOW = new Date('2026-12-02T10:00:00Z');
const minutes = (n) => new Date(NOW.getTime() + n * 60_000);

function testRow(overrides = {}) {
  return {
    status: 'published',
    opens_at: minutes(-30),
    closes_at: minutes(60),
    attempt_limit: 2,
    time_limit_minutes: 20,
    ...overrides,
  };
}

function code(fn) {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
}

describe('AttemptWindow', () => {
  test('allows a start inside the window while attempts remain', () => {
    assert.equal(code(() => new AttemptWindow(testRow()).assertCanStart(1, NOW)), null);
  });

  test('refuses before opening, after closing, once closed and past the limit', () => {
    assert.equal(code(() => new AttemptWindow(testRow({ opens_at: minutes(5) })).assertCanStart(0, NOW)), 'ASSESSMENT_NOT_OPEN');
    assert.equal(code(() => new AttemptWindow(testRow({ closes_at: NOW })).assertCanStart(0, NOW)), 'ASSESSMENT_CLOSED');
    assert.equal(code(() => new AttemptWindow(testRow({ status: 'closed' })).assertCanStart(0, NOW)), 'ASSESSMENT_CLOSED');
    assert.equal(code(() => new AttemptWindow(testRow()).assertCanStart(2, NOW)), 'ATTEMPT_LIMIT_REACHED');
  });

  test('an exception moves the window and adds attempts', () => {
    const window = new AttemptWindow(testRow({ opens_at: minutes(10) }), {
      opens_at: minutes(-1),
      closes_at: null,
      extra_attempts: 1,
    });
    assert.equal(window.attemptLimit, 3);
    assert.equal(code(() => window.assertCanStart(2, NOW)), null);
    assert.equal(window.closesAt.getTime(), minutes(60).getTime());
  });

  test('the deadline is the time limit or the closing date, whichever is first', () => {
    assert.equal(new AttemptWindow(testRow()).deadlineFor(NOW).getTime(), minutes(20).getTime());
    assert.equal(new AttemptWindow(testRow({ closes_at: minutes(5) })).deadlineFor(NOW).getTime(), minutes(5).getTime());
    assert.equal(new AttemptWindow(testRow({ time_limit_minutes: null })).deadlineFor(NOW).getTime(), minutes(60).getTime());
  });
});

describe('deadlines', () => {
  const attempt = { status: 'in_progress', deadline_at: NOW };

  test('answers are accepted until the deadline plus a short grace period', () => {
    assert.equal(isExpired(attempt, new Date(NOW.getTime() + SAVE_GRACE_MS)), false);
    assert.equal(isExpired(attempt, new Date(NOW.getTime() + SAVE_GRACE_MS + 1)), true);
  });

  test('submitted attempts never accept answers', () => {
    assert.equal(code(() => assertAcceptsAnswers({ ...attempt, status: 'submitted' }, NOW)), 'ATTEMPT_SUBMITTED');
    assert.equal(code(() => assertAcceptsAnswers(attempt, minutes(1))), 'ATTEMPT_EXPIRED');
  });
});

describe('buildQuestionOrder', () => {
  const questions = [
    { id: 11, type: 'multiple_choice', options: [{ id: 1 }, { id: 2 }, { id: 3 }] },
    { id: 12, type: 'true_false' },
    { id: 13, type: 'short_answer' },
  ];

  test('keeps the teacher order without shuffling', () => {
    assert.deepEqual(buildQuestionOrder(questions, false), [
      { questionId: 11, optionIds: [1, 2, 3] },
      { questionId: 12 },
      { questionId: 13 },
    ]);
  });

  test('shuffles questions and options with the given random source', () => {
    // random() = 0 always swaps with index 0, which reverses a 3-item list's rotation.
    const order = buildQuestionOrder(questions, true, () => 0);
    assert.deepEqual(order.map((entry) => entry.questionId), [12, 13, 11]);
    assert.deepEqual(order.find((entry) => entry.questionId === 11).optionIds, [2, 3, 1]);
  });

  test('every shuffled order contains each question exactly once', () => {
    for (let run = 0; run < 20; run += 1) {
      const ids = buildQuestionOrder(questions, true).map((entry) => entry.questionId);
      assert.deepEqual([...ids].sort(), [11, 12, 13]);
    }
  });
});

describe('normaliseAnswer', () => {
  const mc = { type: 'multiple_choice', options: [{ id: 1 }, { id: 2 }] };

  test('stores each type in its own shape and reads it back', () => {
    assert.deepEqual(normaliseAnswer(mc, 2, 'a'), { optionId: 2 });
    assert.deepEqual(normaliseAnswer({ type: 'true_false' }, false, 'a'), { value: false });
    assert.deepEqual(normaliseAnswer({ type: 'short_answer' }, 'x', 'a'), { text: 'x' });
    assert.equal(normaliseAnswer(mc, null, 'a'), null);
    assert.equal(answerValue({ optionId: 2 }), 2);
    assert.equal(answerValue({ value: false }), false);
    assert.equal(answerValue({ text: 'x' }), 'x');
    assert.equal(answerValue(null), null);
  });

  test('rejects answers that do not suit the question', () => {
    assert.equal(code(() => normaliseAnswer(mc, 3, 'a')), 'INVALID_ANSWER');
    assert.equal(code(() => normaliseAnswer({ type: 'true_false' }, 'yes', 'a')), 'INVALID_ANSWER');
    assert.equal(code(() => normaliseAnswer({ type: 'short_answer' }, 5, 'a')), 'INVALID_ANSWER');
  });
});
