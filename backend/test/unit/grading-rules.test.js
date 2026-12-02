import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertValidMarks, attemptTotal, autoMark, overall, testCell } from '../../src/modules/grading/grading.rules.js';

const mc = { id: 1, type: 'multiple_choice', maxMarks: 2, options: [{ id: 1, correct: false }, { id: 2, correct: true }] };
const tf = { id: 2, type: 'true_false', maxMarks: 1, correctAnswer: true };
const sa = { id: 3, type: 'short_answer', maxMarks: 2 };

describe('autoMark', () => {
  test('marks multiple choice and true/false against the key', () => {
    assert.deepEqual(autoMark(mc, { optionId: 2 }), { marks: 2, auto: true });
    assert.deepEqual(autoMark(mc, { optionId: 1 }), { marks: 0, auto: true });
    assert.deepEqual(autoMark(tf, { value: false }), { marks: 0, auto: true });
    assert.deepEqual(autoMark(tf, { value: true }), { marks: 1, auto: true });
  });

  test('leaves answered short answers for the teacher and scores unanswered questions zero', () => {
    assert.deepEqual(autoMark(sa, { text: 'Because' }), { marks: null, auto: false });
    assert.deepEqual(autoMark(sa, { text: '   ' }), { marks: 0, auto: true });
    assert.deepEqual(autoMark(mc, null), { marks: 0, auto: true });
  });
});

describe('attemptTotal', () => {
  test('has no total until every answer is marked', () => {
    const pending = attemptTotal([mc, tf, sa], new Map([[1, 2], [2, 1], [3, null]]));
    assert.deepEqual(pending, { marks: null, maxMarks: 5, pending: 1 });
    const done = attemptTotal([mc, tf, sa], new Map([[1, 2], [2, 1], [3, 1.5]]));
    assert.deepEqual(done, { marks: 4.5, maxMarks: 5, pending: 0 });
  });
});

describe('assertValidMarks', () => {
  test('accepts 0 to the maximum in steps of 0.5 only', () => {
    assert.doesNotThrow(() => assertValidMarks(1.5, 2, 'm'));
    for (const bad of [-1, 2.5, 0.3, Number.NaN]) {
      assert.throws(() => assertValidMarks(bad, 2, 'm'), { code: 'INVALID_MARKS' });
    }
  });
});

describe('gradebook cells (REQ-99)', () => {
  const grade = (id, status, marks) => ({ id, status, marks, max_marks: 5, attempt_id: id });

  test('the highest marked attempt counts', () => {
    const cell = testCell([grade(1, 'published', 2), grade(2, 'marked', 4)], false);
    assert.equal(cell.marks, 4);
    assert.equal(cell.status, 'marked');
    assert.equal(cell.percent, 80);
  });

  test('missing, not yet submitted and unmarked work are told apart, never zero', () => {
    assert.equal(testCell([], true).status, 'missing');
    assert.equal(testCell([], false).status, 'not_submitted');
    const unmarked = testCell([grade(1, 'needs_marking', null)], true);
    assert.equal(unmarked.status, 'needs_marking');
    assert.equal(unmarked.marks, null);
  });

  test('the overall percentage only counts work with marks', () => {
    const result = overall([
      { marks: 4, maxMarks: 5 },
      { marks: null, maxMarks: null },
      { marks: 1, maxMarks: 5 },
    ]);
    assert.deepEqual(result, { percent: 50, counted: 2 });
  });
});
