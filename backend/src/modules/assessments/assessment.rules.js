/**
 * Publishing and editing rules for one test (Design Spec 3.2.5.3, REQ-54 to REQ-57).
 * Works on a `tests` row plus questions in API shape, so it needs no database.
 */
import { ConflictError } from '../../lib/errors.js';

/** Once students can start attempts, changing these would change what they answer. */
const LOCKED_ONCE_OPEN = ['questions', 'opensAt'];

export class AssessmentRules {
  constructor(test, questions = []) {
    this.test = test;
    this.questions = questions;
  }

  /** 'upcoming', 'open' or 'closed' once published; null while the test is a draft. */
  availability(now = new Date()) {
    const { status, opens_at: opensAt, closes_at: closesAt } = this.test;
    if (status === 'draft') return null;
    if (status === 'closed' || now >= closesAt) return 'closed';
    return now < opensAt ? 'upcoming' : 'open';
  }

  hasOpened(now = new Date()) {
    return this.test.status !== 'draft' && now >= this.test.opens_at;
  }

  /** Refuses any change to a closed test, and question or opening-date changes once open. */
  assertCanChange(changes, now = new Date()) {
    if (this.test.status === 'closed') {
      throw new ConflictError('ASSESSMENT_CLOSED', 'This test is closed and can no longer be changed.');
    }
    const locked = LOCKED_ONCE_OPEN.filter((field) => field in changes);
    if (locked.length > 0 && this.hasOpened(now)) {
      throw new ConflictError(
        'ASSESSMENT_OPENED',
        'Questions and the opening date cannot change after the test has opened.',
        locked.map((path) => ({ path })),
      );
    }
  }

  /** Every reason the test cannot be published, so the teacher can fix them all at once. */
  publishProblems(now = new Date()) {
    const problems = this.#scheduleProblems(now);
    if (this.questions.length === 0) problems.push(problem('questions', 'Add at least one question.'));
    this.questions.forEach((question, index) => {
      problems.push(...questionProblems(question, `questions.${index}`));
    });
    return problems;
  }

  get totalMarks() {
    return this.questions.reduce((sum, question) => sum + (question.maxMarks ?? 0), 0);
  }

  /** Compact record of the test for the audit log. */
  snapshot() {
    const { test } = this;
    return {
      title: test.title,
      status: test.status,
      timeLimitMinutes: test.time_limit_minutes ?? null,
      attemptLimit: test.attempt_limit,
      shuffleQuestions: Boolean(test.shuffle_questions),
      opensAt: test.opens_at ?? null,
      closesAt: test.closes_at ?? null,
      questionCount: this.questions.length,
      totalMarks: this.totalMarks,
    };
  }

  #scheduleProblems(now) {
    const { opens_at: opensAt, closes_at: closesAt, time_limit_minutes: timeLimit } = this.test;
    const problems = [];
    if (!opensAt) problems.push(problem('opensAt', 'Set the opening date.'));
    if (!closesAt) problems.push(problem('closesAt', 'Set the closing date.'));
    if (!opensAt || !closesAt) return problems;

    if (closesAt <= opensAt) {
      problems.push(problem('closesAt', 'The closing date must be after the opening date.'));
    } else if (timeLimit && timeLimit * 60_000 > closesAt - opensAt) {
      problems.push(problem('timeLimitMinutes', 'The time limit is longer than the test stays open.'));
    }
    if (closesAt <= now) problems.push(problem('closesAt', 'The closing date must be in the future.'));
    return problems;
  }
}

function questionProblems(question, path) {
  const problems = [];
  if (question.maxMarks == null) problems.push(problem(`${path}.maxMarks`, 'Set the marks for this question.'));
  if (question.type === 'multiple_choice') {
    if (question.options.length < 2) problems.push(problem(`${path}.options`, 'Give at least two options.'));
    if (question.options.filter((option) => option.correct).length !== 1) {
      problems.push(problem(`${path}.options`, 'Mark exactly one option as correct.'));
    }
  }
  if (question.type === 'true_false' && question.correctAnswer == null) {
    problems.push(problem(`${path}.correctAnswer`, 'Choose the correct answer.'));
  }
  return problems;
}

function problem(path, message) {
  return { path, message };
}
