/**
 * Rules for starting, answering and closing one student's attempts at a test
 * (Design Spec 3.2.5.3, REQ-56 to REQ-66). These are the integrity controls:
 *   - controlled testing period: no attempt outside the window, unless an exception allows it
 *   - attempt limit: no more attempts than the teacher allowed (plus any granted extra)
 *   - time limit: answers are refused after the deadline and the attempt closes itself
 *   - question randomisation: each attempt gets its own question and option order
 * Works on plain rows, so it needs no database.
 */
import { BadRequestError, ConflictError } from '../../lib/errors.js';

/** Saves that arrive this soon after the deadline still count (slow networks, REQ-64). */
export const SAVE_GRACE_MS = 5_000;
export const MAX_SHORT_ANSWER_LENGTH = 5_000;

export class AttemptWindow {
  /**
   * @param test      `tests` row
   * @param exception `assessment_exceptions` row for this student, or null
   */
  constructor(test, exception = null) {
    this.test = test;
    this.exception = exception;
  }

  get opensAt() {
    return this.exception?.opens_at ?? this.test.opens_at;
  }

  get closesAt() {
    return this.exception?.closes_at ?? this.test.closes_at;
  }

  get attemptLimit() {
    return this.test.attempt_limit + (this.exception?.extra_attempts ?? 0);
  }

  /** Throws the reason this student cannot start another attempt now, if there is one. */
  assertCanStart(attemptsUsed, now = new Date()) {
    if (this.test.status === 'closed') {
      throw new ConflictError('ASSESSMENT_CLOSED', 'This test has been closed by the teacher.');
    }
    if (now < this.opensAt) {
      throw new ConflictError('ASSESSMENT_NOT_OPEN', 'This test has not opened yet.');
    }
    if (now >= this.closesAt) {
      throw new ConflictError('ASSESSMENT_CLOSED', 'The time for this test has ended.');
    }
    if (attemptsUsed >= this.attemptLimit) {
      throw new ConflictError(
        'ATTEMPT_LIMIT_REACHED',
        `You have used all ${this.attemptLimit} of your attempts at this test.`,
      );
    }
  }

  /** When an attempt started now must end: the time limit or the closing date, whichever is first. */
  deadlineFor(now = new Date()) {
    const closes = this.closesAt.getTime();
    const minutes = this.test.time_limit_minutes;
    if (!minutes) return new Date(closes);
    return new Date(Math.min(now.getTime() + minutes * 60_000, closes));
  }
}

/** True once an attempt in progress can no longer accept answers. */
export function isExpired(attempt, now = new Date()) {
  return attempt.status === 'in_progress' && now.getTime() > attempt.deadline_at.getTime() + SAVE_GRACE_MS;
}

/** Throws unless the attempt is still open for answers. */
export function assertAcceptsAnswers(attempt, now = new Date()) {
  if (attempt.status === 'submitted') {
    throw new ConflictError('ATTEMPT_SUBMITTED', 'This attempt has been submitted and can no longer be changed.');
  }
  if (isExpired(attempt, now)) {
    throw new ConflictError('ATTEMPT_EXPIRED', 'The time for this attempt has run out.');
  }
}

/**
 * The order one attempt shows its questions in, and the option order of each multiple-choice
 * question. Without shuffling it is the teacher's order.
 *
 * @param questions questions in teacher (API) shape
 * @param random    returns a number in [0, 1); injectable for tests
 */
export function buildQuestionOrder(questions, shuffle, random = Math.random) {
  const order = questions.map((question) => {
    const entry = { questionId: question.id };
    if (question.type === 'multiple_choice') {
      const optionIds = question.options.map((option) => option.id);
      entry.optionIds = shuffle ? shuffled(optionIds, random) : optionIds;
    }
    return entry;
  });
  return shuffle ? shuffled(order, random) : order;
}

/** Fisher-Yates shuffle into a new array. */
function shuffled(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Checks a student's answer against the question it is for and returns what is stored.
 * `null` clears the answer.
 */
export function normaliseAnswer(question, answer, path) {
  if (answer === null) return null;
  if (question.type === 'multiple_choice') {
    const valid = Number.isInteger(answer) && question.options.some((option) => option.id === answer);
    if (!valid) throw invalidAnswer(path, 'Choose one of the options.');
    return { optionId: answer };
  }
  if (question.type === 'true_false') {
    if (typeof answer !== 'boolean') throw invalidAnswer(path, 'Answer true or false.');
    return { value: answer };
  }
  if (typeof answer !== 'string') throw invalidAnswer(path, 'Answer in words.');
  if (answer.length > MAX_SHORT_ANSWER_LENGTH) {
    throw invalidAnswer(path, `Keep the answer under ${MAX_SHORT_ANSWER_LENGTH} characters.`);
  }
  return { text: answer };
}

/** Stored answer -> the plain value the API sends back. */
export function answerValue(stored) {
  if (stored == null) return null;
  if ('optionId' in stored) return stored.optionId;
  if ('value' in stored) return stored.value;
  return stored.text ?? null;
}

function invalidAnswer(path, message) {
  return new BadRequestError('INVALID_ANSWER', message, [{ path, message }]);
}
