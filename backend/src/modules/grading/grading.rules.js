/**
 * Marking rules (SRS F12 to F14). Pure functions on questions in teacher (API) shape and
 * stored answers, so they need no database.
 */
import { BadRequestError } from '../../lib/errors.js';

/**
 * Marks one answer on submission (REQ-77, 79). Multiple choice and true/false are compared with
 * the answer key. An answered short answer needs a teacher (REQ-80); an unanswered question of
 * any type scores zero, because there is nothing to mark.
 *
 * @returns {{ marks: number|null, auto: boolean }}
 */
export function autoMark(question, stored) {
  const max = question.maxMarks ?? 0;
  if (!isAnswered(stored)) return { marks: 0, auto: true };
  if (question.type === 'multiple_choice') {
    const correct = question.options.find((option) => option.correct)?.id;
    return { marks: stored.optionId === correct ? max : 0, auto: true };
  }
  if (question.type === 'true_false') {
    return { marks: stored.value === question.correctAnswer ? max : 0, auto: true };
  }
  return { marks: null, auto: false };
}

export function isAnswered(stored) {
  if (stored == null) return false;
  if ('text' in stored) return stored.text.trim() !== '';
  return true;
}

/**
 * The grade for an attempt from its marked answers. Until every answer has marks the total is
 * left empty, so an incomplete score is never shown as final (REQ-80, 106).
 */
export function attemptTotal(questions, marksByQuestion) {
  const maxMarks = sum(questions.map((question) => question.maxMarks ?? 0));
  const pending = questions.filter((question) => marksByQuestion.get(question.id) == null).length;
  if (pending > 0) return { marks: null, maxMarks, pending };
  return { marks: sum(questions.map((question) => marksByQuestion.get(question.id))), maxMarks, pending: 0 };
}

/** Marks must lie between 0 and the maximum, in steps of 0.5 (REQ-87). */
export function assertValidMarks(marks, maxMarks, path) {
  const valid = Number.isFinite(marks) && marks >= 0 && marks <= maxMarks && Number.isInteger(marks * 2);
  if (!valid) {
    const message = `Marks must be between 0 and ${maxMarks}, in steps of 0.5.`;
    throw new BadRequestError('INVALID_MARKS', message, [{ path, message }]);
  }
}

export function percent(marks, maxMarks) {
  if (marks == null || !maxMarks) return null;
  return Math.round((marks / maxMarks) * 1000) / 10;
}

/**
 * One gradebook cell for a student and a test (REQ-99): never a zero just because something is
 * missing or unmarked. The highest marked attempt counts.
 *
 * @param grades this student's grade rows for the test
 * @param testClosed whether the window has ended (then no attempt means "missing")
 */
export function testCell(grades, testClosed) {
  const marked = grades.filter((grade) => grade.status !== 'needs_marking' && grade.marks != null);
  if (marked.length > 0) {
    const best = marked.reduce((a, b) => (Number(b.marks) > Number(a.marks) ? b : a));
    return {
      status: best.status === 'published' ? 'published' : 'marked',
      gradeId: best.id,
      attemptId: best.attempt_id ?? null,
      marks: Number(best.marks),
      maxMarks: Number(best.max_marks),
      percent: percent(Number(best.marks), Number(best.max_marks)),
    };
  }
  if (grades.length > 0) {
    return { status: 'needs_marking', gradeId: grades[0].id, attemptId: grades[0].attempt_id ?? null, marks: null, maxMarks: Number(grades[0].max_marks), percent: null };
  }
  return { status: testClosed ? 'missing' : 'not_submitted', gradeId: null, attemptId: null, marks: null, maxMarks: null, percent: null };
}

/** A student's percentage over the work that has marks; missing and unmarked work is listed, not averaged in. */
export function overall(cells) {
  const counted = cells.filter((cell) => cell.marks != null);
  if (counted.length === 0) return { percent: null, counted: 0 };
  const marks = sum(counted.map((cell) => cell.marks));
  const max = sum(counted.map((cell) => cell.maxMarks));
  return { percent: percent(marks, max), counted: counted.length };
}

function sum(values) {
  return values.reduce((total, value) => total + Number(value), 0);
}
