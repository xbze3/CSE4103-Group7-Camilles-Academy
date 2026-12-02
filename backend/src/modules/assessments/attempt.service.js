/**
 * AttemptService (Design Spec 3.2.5): students start, answer and submit attempts at
 * published tests; class teachers grant exceptions and follow participation.
 *
 * The integrity controls live in attempt.rules.js and are enforced here, on the server:
 * the window, the attempt limit, the time limit and the per-attempt question order.
 *
 * Attempts close themselves: whenever an attempt is read or written after its deadline it is
 * submitted with the answers saved so far (REQ-64), so no background job is needed.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { assertClassWritable, canAccessClass } from '../access/scope.service.js';
import { ROLES } from '../access/roles.js';
import { ACTIVITY, record as recordActivity } from '../activity/activity.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as enrollmentModel from '../enrollments/enrollment.model.js';
import * as gradingService from '../grading/grading.service.js';
import { loadForTeacher } from './assessment.access.js';
import * as assessmentModel from './assessment.model.js';
import * as attemptModel from './attempt.model.js';
import {
  AttemptWindow,
  answerValue,
  assertAcceptsAnswers,
  buildQuestionOrder,
  isExpired,
  normaliseAnswer,
} from './attempt.rules.js';
import * as questionModel from './question.model.js';

/**
 * Starts a new attempt, or returns the one already in progress so a student who reloads the
 * page carries on where they were. `created` tells the two apart.
 */
export async function startAttempt(student, testId, now = new Date()) {
  const result = await db.transaction(async (trx) => {
    // Locking the test row makes concurrent starts by the same student queue up, so the
    // attempt limit cannot be beaten by double-clicking.
    const test = await loadForStudent(student, testId, trx, { forUpdate: true });
    await closeExpired({ testId: test.id, studentId: student.id }, trx, now);

    const open = await attemptModel.findOpen(test.id, student.id, trx);
    if (open) return { attemptId: open.id, created: false };

    const exception = await attemptModel.findException(test.id, student.id, trx);
    const window = new AttemptWindow(test, exception);
    const used = await attemptModel.countForStudent(test.id, student.id, trx);
    window.assertCanStart(used, now);

    const questions = await questionModel.findByTestId(test.id, trx);
    const attemptId = await attemptModel.insert(
      {
        test_id: test.id,
        student_id: student.id,
        attempt_number: used + 1,
        started_at: now,
        deadline_at: window.deadlineFor(now),
        question_order: buildQuestionOrder(questions, Boolean(test.shuffle_questions)),
      },
      trx,
    );
    await recordActivity(trx, ACTIVITY.ATTEMPT_STARTED, {
      studentId: student.id,
      classId: test.class_id,
      recordId: attemptId,
      at: now,
    });
    return { attemptId, created: true };
  });
  return { attempt: await getAttempt(student, result.attemptId), created: result.created };
}

/** The attempt with its questions in this attempt's order and the answers saved so far. */
export async function getAttempt(user, attemptId) {
  const attempt = await db.transaction(async (trx) => {
    const row = await loadAttempt(user, attemptId, trx, { forUpdate: true });
    if (isExpired(row)) return closeAttempt(trx, row, 'time_expired');
    return row;
  });
  return toAttemptView(attempt, user);
}

/**
 * Saves some or all answers (REQ-61). Each call replaces the given answers only, so the page
 * can autosave one question at a time.
 */
export async function saveResponses(student, attemptId, responses) {
  const outcome = await db.transaction(async (trx) => {
    const attempt = await loadOwnAttempt(student, attemptId, trx);
    if (isExpired(attempt)) {
      await closeAttempt(trx, attempt, 'time_expired');
      return 'expired';
    }
    assertAcceptsAnswers(attempt);
    const questions = await questionsById(attempt, trx);
    const answers = responses.map((response, index) => {
      const question = questions.get(response.questionId);
      if (!question) {
        const message = 'That question is not part of this attempt.';
        throw new BadRequestError('INVALID_ANSWER', message, [{ path: `responses.${index}.questionId`, message }]);
      }
      return {
        questionId: question.id,
        answer: normaliseAnswer(question, response.answer, `responses.${index}.answer`),
      };
    });
    await attemptModel.saveResponses(attempt.id, answers, trx);
    return 'saved';
  });
  if (outcome === 'expired') {
    // The attempt has just been submitted with what was saved before the deadline.
    throw new ConflictError('ATTEMPT_EXPIRED', 'The time for this attempt has run out.');
  }
  return getAttempt(student, attemptId);
}

/** Final submission after the student confirms (REQ-63). Submitted answers never change (REQ-65). */
export async function submitAttempt(student, attemptId) {
  await db.transaction(async (trx) => {
    const attempt = await loadOwnAttempt(student, attemptId, trx);
    if (isExpired(attempt)) return closeAttempt(trx, attempt, 'time_expired');
    assertAcceptsAnswers(attempt);
    return closeAttempt(trx, attempt, 'student');
  });
  return getAttempt(student, attemptId);
}

/** Submits every attempt still in progress when the teacher closes a test early. */
export async function closeOpenAttemptsForTest(testId, trx) {
  const open = await attemptModel.findOpenForTest(testId, trx);
  for (const attempt of open) {
    await closeAttempt(trx, attempt, isExpired(attempt) ? 'time_expired' : 'test_closed');
  }
}

/**
 * Gives one student a different window and/or extra attempts (REQ-56 "authorized exception").
 * Granting again replaces the earlier exception.
 */
export async function grantException(actor, testId, input, { ip }) {
  return db.transaction(async (trx) => {
    const { test, cls } = await loadForTeacher(actor, testId, trx, { forUpdate: true });
    assertClassWritable(cls);
    if (test.status === 'draft') {
      throw new BadRequestError('NOT_PUBLISHED', 'Publish the test before granting exceptions.');
    }
    if (!(await enrollmentModel.isActivelyEnrolled(input.studentId, test.class_id, trx))) {
      throw new BadRequestError('NOT_ENROLLED', 'That student is not enrolled in this class.', [
        { path: 'studentId', message: 'Choose a student enrolled in this class.' },
      ]);
    }
    const opensAt = input.opensAt ?? null;
    const closesAt = input.closesAt ?? null;
    if ((opensAt ?? test.opens_at) >= (closesAt ?? test.closes_at)) {
      const message = 'The closing date must be after the opening date.';
      throw new BadRequestError('INVALID_EXCEPTION', message, [{ path: 'closesAt', message }]);
    }
    const before = await attemptModel.findException(test.id, input.studentId, trx);
    const row = await attemptModel.upsertException(
      {
        test_id: test.id,
        student_id: input.studentId,
        opens_at: opensAt,
        closes_at: closesAt,
        extra_attempts: input.extraAttempts ?? 0,
        reason: input.reason,
        granted_by: actor.id,
        updated_at: new Date(),
      },
      trx,
    );
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.ASSESSMENT_EXCEPTION_GRANTED,
      recordType: 'test',
      recordId: test.id,
      campusId: cls.campus_id,
      oldValue: before ? attemptModel.toException(before) : undefined,
      newValue: attemptModel.toException(row),
      ip,
    });
    return attemptModel.toException(row);
  });
}

/**
 * Participation for a test (REQ-125, 126, 128): every actively enrolled student with their
 * attempts, and whether they completed, are attempting or have not attempted it.
 */
export async function listResults(actor, testId) {
  const test = await db.transaction(async (trx) => {
    const loaded = await loadForTeacher(actor, testId, trx);
    await closeExpired({ testId: loaded.test.id }, trx);
    return loaded.test;
  });
  const [students, attempts, exceptions, grades] = await Promise.all([
    db('enrollments')
      .join('users', 'users.id', 'enrollments.student_id')
      .where({ 'enrollments.class_id': test.class_id, 'enrollments.status': 'active' })
      .orderBy('users.name')
      .select('users.id', 'users.name', 'users.user_code'),
    attemptModel.listForTest(test.id),
    attemptModel.listExceptions(test.id),
    db('grades').where({ test_id: test.id }).select('attempt_id', 'status', 'marks', 'max_marks'),
  ]);
  const gradeByAttempt = new Map(grades.map((grade) => [grade.attempt_id, grade]));
  const exceptionByStudent = new Map(exceptions.map((row) => [row.student_id, attemptModel.toException(row)]));

  const rows = students.map((student) => {
    const own = attempts.filter((attempt) => attempt.student_id === student.id);
    let participation = 'not_attempted';
    if (own.some((attempt) => attempt.status === 'submitted')) participation = 'completed';
    else if (own.length > 0) participation = 'in_progress';
    return {
      student: { id: student.id, name: student.name, userCode: student.user_code },
      participation,
      attempts: own.map((attempt) => {
        const grade = gradeByAttempt.get(attempt.id);
        return {
          ...toAttemptSummary(attempt),
          grade: grade
            ? { status: grade.status, marks: grade.marks == null ? null : Number(grade.marks), maxMarks: Number(grade.max_marks) }
            : null,
        };
      }),
      exception: exceptionByStudent.get(student.id) ?? null,
    };
  });

  const count = (status) => rows.filter((row) => row.participation === status).length;
  return {
    assessmentId: test.id,
    summary: {
      enrolled: rows.length,
      completed: count('completed'),
      inProgress: count('in_progress'),
      notAttempted: count('not_attempted'),
    },
    students: rows,
  };
}

/** Attempt counts and the open attempt for each of a student's tests (used by /me/assessments). */
export async function attemptStateForStudent(studentId, tests) {
  const testIds = tests.map((test) => test.id);
  await db.transaction((trx) => closeExpired({ studentId }, trx));
  const [attempts, exceptions] = await Promise.all([
    attemptModel.listForStudent(studentId, testIds),
    attemptModel.exceptionsForStudent(studentId, testIds),
  ]);
  return new Map(
    tests.map((test) => {
      const own = attempts.filter((attempt) => attempt.test_id === test.id);
      const exception = exceptions.find((row) => row.test_id === test.id) ?? null;
      const window = new AttemptWindow(
        { attempt_limit: test.attemptLimit, opens_at: test.opensAt, closes_at: test.closesAt },
        exception,
      );
      const open = own.find((attempt) => attempt.status === 'in_progress');
      return [
        test.id,
        {
          attemptsUsed: own.length,
          attemptLimit: window.attemptLimit,
          opensAt: window.opensAt,
          closesAt: window.closesAt,
          inProgressAttemptId: open?.id ?? null,
          attempts: own.map(toAttemptSummary),
        },
      ];
    }),
  );
}

async function loadForStudent(student, testId, conn, { forUpdate = false } = {}) {
  const test = await assessmentModel.findRawById(testId, conn, { forUpdate });
  if (!test || test.status === 'draft') throw new NotFoundError('Assessment');
  if (!(await enrollmentModel.isActivelyEnrolled(student.id, test.class_id, conn))) {
    throw new ScopeDeniedError('Assessment');
  }
  return test;
}

/** The student's own attempt, locked for the rest of the transaction. */
async function loadOwnAttempt(student, attemptId, trx) {
  const attempt = await attemptModel.findRawById(attemptId, trx, { forUpdate: true });
  if (!attempt) throw new NotFoundError('Attempt');
  if (attempt.student_id !== student.id) throw new ScopeDeniedError('Attempt');
  await loadForStudent(student, attempt.test_id, trx);
  return attempt;
}

/** The student who owns it, or the class teacher and campus administrators. */
async function loadAttempt(user, attemptId, trx, options) {
  if (user.role === ROLES.STUDENT) return loadOwnAttempt(user, attemptId, trx);
  const attempt = await attemptModel.findRawById(attemptId, trx, options);
  if (!attempt) throw new NotFoundError('Attempt');
  const test = await assessmentModel.findRawById(attempt.test_id, trx);
  if (!(await canAccessClass(user, test.class_id, 'teach', trx))) throw new ScopeDeniedError('Attempt');
  return attempt;
}

async function closeExpired(filter, trx, now = new Date()) {
  const expired = await attemptModel.findExpiredOpen(filter, trx, now);
  for (const attempt of expired) await closeAttempt(trx, attempt, 'time_expired');
}

const CLOSE_ACTIVITY = {
  student: ACTIVITY.ATTEMPT_SUBMITTED,
  time_expired: ACTIVITY.ATTEMPT_TIME_EXPIRED,
  test_closed: ACTIVITY.ATTEMPT_CLOSED_BY_TEACHER,
};

/**
 * Submits an attempt. An attempt that ran out of time counts as submitted at its deadline,
 * with whatever was saved before it (REQ-64).
 */
async function closeAttempt(trx, attempt, reason) {
  const submittedAt = reason === 'time_expired' ? attempt.deadline_at : new Date();
  await attemptModel.update(attempt.id, { status: 'submitted', submitted_at: submittedAt, submit_reason: reason }, trx);
  const closed = { ...attempt, status: 'submitted', submitted_at: submittedAt, submit_reason: reason };
  const test = await assessmentModel.findRawById(attempt.test_id, trx);
  await recordActivity(trx, CLOSE_ACTIVITY[reason], {
    studentId: attempt.student_id,
    classId: test.class_id,
    recordId: attempt.id,
    at: submittedAt,
  });
  await gradingService.markOnSubmit(trx, closed, test);
  return closed;
}

async function questionsById(attempt, conn) {
  const questions = await questionModel.findByTestId(attempt.test_id, conn);
  return new Map(questions.map((question) => [question.id, question]));
}

function toAttemptSummary(attempt) {
  return {
    id: attempt.id,
    attemptNumber: attempt.attempt_number,
    status: attempt.status,
    startedAt: attempt.started_at,
    deadlineAt: attempt.deadline_at,
    submittedAt: attempt.submitted_at ?? null,
    submitReason: attempt.submit_reason ?? null,
  };
}

/**
 * Questions are shown in this attempt's order, multiple-choice options in this attempt's
 * option order. Answer keys are never included here.
 */
async function toAttemptView(attempt, user) {
  const [testRow, questions, responses, marking] = await Promise.all([
    assessmentModel.findById(attempt.test_id),
    questionsById(attempt, db),
    attemptModel.responsesFor(attempt.id),
    gradingService.markingFor(attempt, user),
  ]);
  const saved = new Map(responses.map((row) => [row.question_id, row]));
  const order = attemptModel.parseJson(attempt.question_order);

  const view = {
    ...toAttemptSummary(attempt),
    serverNow: new Date(),
    assessment: {
      id: testRow.id,
      title: testRow.title,
      instructions: testRow.instructions ?? null,
      timeLimitMinutes: testRow.time_limit_minutes ?? null,
      class: { id: testRow.class_id, code: testRow.class_code, name: testRow.class_name },
    },
    questions: order.map((entry, index) => {
      const question = questions.get(entry.questionId);
      const response = saved.get(question.id);
      const item = {
        id: question.id,
        number: index + 1,
        type: question.type,
        prompt: question.prompt,
        maxMarks: question.maxMarks,
        answer: answerValue(attemptModel.parseJson(response?.answer)),
        savedAt: response?.saved_at ?? null,
      };
      if (question.type === 'multiple_choice') {
        const byId = new Map(question.options.map((option) => [option.id, option]));
        item.options = entry.optionIds.map((id) => ({ id, text: byId.get(id).text }));
      }
      if (marking.visible) {
        item.marking = {
          marks: response?.marks_awarded == null ? null : Number(response.marks_awarded),
          autoMarked: Boolean(response?.auto_marked),
          feedback: response?.feedback ?? null,
          correctAnswer:
            question.type === 'multiple_choice'
              ? (question.options.find((option) => option.correct)?.id ?? null)
              : question.type === 'true_false'
                ? question.correctAnswer
                : null,
        };
      }
      return item;
    }),
  };
  view.grade = marking.grade;
  if (user.role !== ROLES.STUDENT) {
    const student = await db('users').where({ id: attempt.student_id }).first('id', 'name', 'user_code');
    view.studentId = student.id;
    view.student = { id: student.id, name: student.name, userCode: student.user_code };
  }
  return view;
}
