/**
 * GradingService (Design Spec 3.2.7; SRS F12 to F14): automatic marking on submission, the
 * marking queue, teacher marks and feedback, releasing results, the class gradebook, manual
 * grades and each student's released results.
 *
 * Every change to marks that already existed is kept in grade_history and written to the audit
 * log in the same transaction (REQ-83, 91, 97, 141).
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { ROLES } from '../access/roles.js';
import { assertClassWritable, campusIdsFor, canAccessClass, scopeToAdminCampuses } from '../access/scope.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as classModel from '../classes/class.model.js';
import * as notifications from '../communication/notification.service.js';
import * as enrollmentModel from '../enrollments/enrollment.model.js';
import { loadForTeacher } from '../assessments/assessment.access.js';
import { parseJson } from '../assessments/attempt.model.js';
import * as questionModel from '../assessments/question.model.js';
import { assertValidMarks, attemptTotal, autoMark, overall, percent, testCell } from './grading.rules.js';

const num = (value) => (value == null ? null : Number(value));

/**
 * Marks what can be marked automatically and creates the attempt's grade. Runs inside the
 * transaction that submits the attempt. Unanswered questions get an empty answer row with zero
 * marks, so every question of the attempt has exactly one row.
 */
export async function markOnSubmit(trx, attempt, test) {
  const questions = await questionModel.findByTestId(test.id, trx);
  const rows = await trx('responses').where({ attempt_id: attempt.id });
  const byQuestion = new Map(rows.map((row) => [row.question_id, row]));
  const marks = new Map();

  for (const question of questions) {
    const row = byQuestion.get(question.id);
    const result = autoMark(question, parseJson(row?.answer));
    marks.set(question.id, result.marks);
    const values = { marks_awarded: result.marks, auto_marked: result.auto };
    if (row) await trx('responses').where({ id: row.id }).update(values);
    else await trx('responses').insert({ attempt_id: attempt.id, question_id: question.id, answer: null, ...values });
  }

  const total = attemptTotal(questions, marks);
  await trx('grades').insert({
    class_id: test.class_id,
    student_id: attempt.student_id,
    kind: 'test',
    test_id: test.id,
    attempt_id: attempt.id,
    marks: total.marks,
    max_marks: total.maxMarks,
    status: total.pending > 0 ? 'needs_marking' : 'marked',
    graded_at: total.pending > 0 ? null : new Date(),
  });
}

/** Attempts with short answers waiting for marks, oldest first (REQ-84, 133). */
export async function markingQueue(user) {
  const query = db('grades')
    .join('attempts', 'attempts.id', 'grades.attempt_id')
    .join('tests', 'tests.id', 'grades.test_id')
    .join('subject_classes', 'subject_classes.id', 'grades.class_id')
    .join('users', 'users.id', 'grades.student_id')
    .where('grades.status', 'needs_marking')
    .select(
      'grades.id as grade_id',
      'attempts.id as attempt_id',
      'attempts.attempt_number',
      'attempts.submitted_at',
      'tests.id as test_id',
      'tests.title as test_title',
      'subject_classes.id as class_id',
      'subject_classes.name as class_name',
      'subject_classes.code as class_code',
      'users.id as student_id',
      'users.name as student_name',
      'users.user_code as student_code',
      db('responses').count('*').whereRaw('responses.attempt_id = attempts.id').whereNull('marks_awarded').as('pending'),
    )
    .orderBy([{ column: 'attempts.submitted_at' }, { column: 'grades.id' }]);
  if (user.role === ROLES.TEACHER) {
    query.where('subject_classes.teacher_id', user.id).whereIn('subject_classes.campus_id', campusIdsFor(user, ROLES.TEACHER));
  } else {
    scopeToAdminCampuses(query, user, 'subject_classes.campus_id');
  }
  const rows = await query;
  return rows.map((row) => ({
    gradeId: row.grade_id,
    attemptId: row.attempt_id,
    attemptNumber: row.attempt_number,
    submittedAt: row.submitted_at,
    pendingAnswers: Number(row.pending),
    assessment: { id: row.test_id, title: row.test_title },
    class: { id: row.class_id, name: row.class_name, code: row.class_code },
    student: { id: row.student_id, name: row.student_name, userCode: row.student_code },
  }));
}

/**
 * The class teacher marks answers and gives feedback (REQ-81, 83 to 88). Automatic marks can be
 * corrected the same way. The total is recalculated from the answers each time.
 */
export async function markAttempt(actor, attemptId, input, { ip }) {
  await db.transaction(async (trx) => {
    const attempt = await trx('attempts').where({ id: attemptId }).first().forUpdate();
    if (!attempt) throw new NotFoundError('Attempt');
    const test = await trx('tests').where({ id: attempt.test_id }).first();
    if (!(await canAccessClass(actor, test.class_id, 'teach', trx))) throw new ScopeDeniedError('Attempt');
    const cls = await classModel.findRawById(test.class_id, trx);
    assertClassWritable(cls);
    if (attempt.status !== 'submitted') {
      throw new ConflictError('ATTEMPT_IN_PROGRESS', 'This attempt has not been submitted yet.');
    }
    const grade = await trx('grades').where({ attempt_id: attempt.id }).first().forUpdate();
    const questions = await questionModel.findByTestId(test.id, trx);
    const byId = new Map(questions.map((question) => [question.id, question]));
    const rows = new Map((await trx('responses').where({ attempt_id: attempt.id })).map((row) => [row.question_id, row]));
    const now = new Date();

    for (const [index, change] of (input.responses ?? []).entries()) {
      const question = byId.get(change.questionId);
      const path = `responses.${index}`;
      if (!question) {
        throw new BadRequestError('INVALID_MARKS', 'That question is not part of this test.', [
          { path: `${path}.questionId`, message: 'That question is not part of this test.' },
        ]);
      }
      assertValidMarks(change.marks, question.maxMarks ?? 0, `${path}.marks`);
      let row = rows.get(question.id);
      if (!row) {
        const [id] = await trx('responses').insert({ attempt_id: attempt.id, question_id: question.id, answer: null });
        row = { id, question_id: question.id, marks_awarded: null, feedback: null };
      }
      const oldMarks = num(row.marks_awarded);
      const feedback = change.feedback === undefined ? row.feedback : change.feedback;
      await trx('responses')
        .where({ id: row.id })
        .update({ marks_awarded: change.marks, auto_marked: false, feedback, marked_by: actor.id, marked_at: now });
      if (oldMarks !== change.marks || (row.feedback ?? null) !== (feedback ?? null)) {
        await trx('grade_history').insert({
          grade_id: grade.id,
          question_id: question.id,
          old_marks: oldMarks,
          new_marks: change.marks,
          old_feedback: row.feedback ?? null,
          new_feedback: feedback ?? null,
          changed_by: actor.id,
        });
      }
      if (oldMarks != null && oldMarks !== change.marks) {
        await recordAudit(trx, {
          actorId: actor.id,
          eventType: AUDIT_EVENTS.GRADE_CHANGED,
          recordType: 'grade',
          recordId: grade.id,
          campusId: cls.campus_id,
          oldValue: { questionId: question.id, marks: oldMarks },
          newValue: { questionId: question.id, marks: change.marks },
          ip,
        });
      }
      rows.set(question.id, { ...row, marks_awarded: change.marks });
    }

    const total = attemptTotal(questions, new Map([...rows].map(([id, row]) => [id, num(row.marks_awarded)])));
    const feedback = input.feedback === undefined ? grade.feedback : input.feedback;
    if (input.feedback !== undefined && (grade.feedback ?? null) !== (feedback ?? null)) {
      await trx('grade_history').insert({
        grade_id: grade.id,
        old_feedback: grade.feedback ?? null,
        new_feedback: feedback ?? null,
        old_marks: num(grade.marks),
        new_marks: total.marks,
        changed_by: actor.id,
      });
    }
    let status = 'needs_marking';
    if (total.pending === 0) status = grade.status === 'published' ? 'published' : 'marked';
    await trx('grades')
      .where({ id: grade.id })
      .update({ marks: total.marks, feedback, status, graded_by: actor.id, graded_at: now, updated_at: now });
  });
}

/**
 * Releases a test's marked results to students and their parents (REQ-89, 90). Attempts that
 * still need marking stay unreleased; the count is returned so the teacher knows.
 */
export async function publishTestResults(actor, testId, { ip }) {
  return db.transaction(async (trx) => {
    const { test, cls } = await loadForTeacher(actor, testId, trx, { forUpdate: true });
    assertClassWritable(cls);
    const now = new Date();
    const releasing = await trx('grades').where({ test_id: test.id, status: 'marked' }).select('student_id', 'attempt_id');
    const published = await trx('grades')
      .where({ test_id: test.id, status: 'marked' })
      .update({ status: 'published', published_by: actor.id, published_at: now, updated_at: now });
    await notifications.resultsReleased(
      trx,
      releasing.map((grade) => ({ studentId: grade.student_id, title: test.title, studentLink: `/attempts/${grade.attempt_id}` })),
    );
    const waiting = await trx('grades').where({ test_id: test.id, status: 'needs_marking' }).count('* as n').first();
    if (published > 0) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.GRADES_PUBLISHED,
        recordType: 'test',
        recordId: test.id,
        campusId: cls.campus_id,
        newValue: { published },
        ip,
      });
    }
    return { published, stillNeedMarking: Number(waiting.n) };
  });
}

/** Releases a column of manual grades in a class (the same rule as for tests). */
export async function publishManualResults(actor, classId, title, { ip }) {
  return db.transaction(async (trx) => {
    if (!(await canAccessClass(actor, classId, 'teach', trx))) throw new ScopeDeniedError('Class');
    const cls = await classModel.findRawById(classId, trx);
    assertClassWritable(cls);
    const now = new Date();
    const releasing = await trx('grades').where({ class_id: classId, kind: 'manual', title, status: 'marked' }).pluck('student_id');
    const published = await trx('grades')
      .where({ class_id: classId, kind: 'manual', title, status: 'marked' })
      .update({ status: 'published', published_by: actor.id, published_at: now, updated_at: now });
    await notifications.resultsReleased(
      trx,
      releasing.map((studentId) => ({ studentId, title, studentLink: '/grades' })),
    );
    if (published > 0) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.GRADES_PUBLISHED,
        recordType: 'class',
        recordId: classId,
        campusId: cls.campus_id,
        newValue: { title, published },
        ip,
      });
    }
    return { published, stillNeedMarking: 0 };
  });
}

/** Records a mark for work done outside the platform (REQ-94). Saved unreleased. */
export async function createManualGrade(actor, cls, input, { ip }) {
  return db.transaction(async (trx) => {
    assertClassWritable(cls);
    if (!(await enrollmentModel.isActivelyEnrolled(input.studentId, cls.id, trx))) {
      throw new BadRequestError('NOT_ENROLLED', 'That student is not enrolled in this class.', [
        { path: 'studentId', message: 'Choose a student enrolled in this class.' },
      ]);
    }
    assertValidMarks(input.marks, input.maxMarks, 'marks');
    const existing = await trx('grades').where({ class_id: cls.id, kind: 'manual', title: input.title, student_id: input.studentId }).first();
    if (existing) {
      throw new ConflictError('GRADE_EXISTS', 'This student already has a mark with that title. Change it instead.');
    }
    const [id] = await trx('grades').insert({
      class_id: cls.id,
      student_id: input.studentId,
      kind: 'manual',
      title: input.title,
      marks: input.marks,
      max_marks: input.maxMarks,
      feedback: input.feedback ?? null,
      status: 'marked',
      graded_by: actor.id,
      graded_at: new Date(),
    });
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.GRADE_CREATED,
      recordType: 'grade',
      recordId: id,
      campusId: cls.campus.id,
      newValue: { studentId: input.studentId, title: input.title, marks: input.marks, maxMarks: input.maxMarks },
      ip,
    });
    return toGrade(await trx('grades').where({ id }).first());
  });
}

/**
 * Changes a grade's feedback, or the marks of a manual grade. Test marks are changed answer by
 * answer through the attempt, so the total always matches the answers.
 */
export async function updateGrade(actor, gradeId, changes, { ip }) {
  return db.transaction(async (trx) => {
    const grade = await trx('grades').where({ id: gradeId }).first().forUpdate();
    if (!grade) throw new NotFoundError('Grade');
    if (!(await canAccessClass(actor, grade.class_id, 'teach', trx))) throw new ScopeDeniedError('Grade');
    const cls = await classModel.findRawById(grade.class_id, trx);
    assertClassWritable(cls);
    if (changes.marks !== undefined && grade.kind !== 'manual') {
      throw new ConflictError('MARK_THE_ANSWERS', 'Test marks are changed on the answers, so the total stays correct.');
    }
    const values = { updated_at: new Date(), graded_by: actor.id, graded_at: new Date() };
    if (changes.marks !== undefined) {
      assertValidMarks(changes.marks, Number(grade.max_marks), 'marks');
      values.marks = changes.marks;
    }
    if (changes.feedback !== undefined) values.feedback = changes.feedback;
    await trx('grades').where({ id: grade.id }).update(values);

    const oldMarks = num(grade.marks);
    const newMarks = changes.marks ?? oldMarks;
    await trx('grade_history').insert({
      grade_id: grade.id,
      old_marks: oldMarks,
      new_marks: newMarks,
      old_feedback: grade.feedback ?? null,
      new_feedback: changes.feedback === undefined ? (grade.feedback ?? null) : changes.feedback,
      changed_by: actor.id,
    });
    if (oldMarks !== newMarks) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.GRADE_CHANGED,
        recordType: 'grade',
        recordId: grade.id,
        campusId: cls.campus_id,
        oldValue: { marks: oldMarks },
        newValue: { marks: newMarks },
        ip,
      });
    }
    return toGrade(await trx('grades').where({ id: grade.id }).first());
  });
}

/**
 * The class gradebook (REQ-92 to 99): one row per enrolled student, one column per published
 * test and per manual mark title. Each cell says what state the work is in, so missing and
 * unmarked work is never shown as zero.
 */
export async function gradebook(classId, now = new Date()) {
  const [students, tests, grades, assignments, submitted] = await Promise.all([
    db('enrollments')
      .join('users', 'users.id', 'enrollments.student_id')
      .where({ 'enrollments.class_id': classId, 'enrollments.status': 'active' })
      .orderBy('users.name')
      .select('users.id', 'users.name', 'users.user_code'),
    db('tests')
      .where({ class_id: classId })
      .whereIn('status', ['published', 'closed'])
      .orderBy([{ column: 'opens_at' }, { column: 'id' }])
      .select(
        'id',
        'title',
        'status',
        'closes_at',
        db('questions').sum('max_marks').whereRaw('questions.test_id = tests.id').as('total_marks'),
      ),
    db('grades').where({ class_id: classId }),
    db('assignments').where({ class_id: classId, status: 'published' }).orderBy([{ column: 'due_at' }, { column: 'id' }]),
    db('assignment_submissions')
      .join('assignments', 'assignments.id', 'assignment_submissions.assignment_id')
      .where('assignments.class_id', classId)
      .distinct('assignment_submissions.assignment_id', 'assignment_submissions.student_id'),
  ]);
  const handedIn = new Set(submitted.map((row) => `${row.assignment_id}:${row.student_id}`));

  const manualTitles = [...new Set(grades.filter((grade) => grade.kind === 'manual').map((grade) => grade.title))].sort();
  const columns = [
    ...tests.map((test) => ({
      key: `test:${test.id}`,
      kind: 'test',
      assessmentId: test.id,
      title: test.title,
      maxMarks: Number(test.total_marks ?? 0),
      closed: test.status === 'closed' || now >= test.closes_at,
    })),
    ...assignments.map((assignment) => ({
      key: `assignment:${assignment.id}`,
      kind: 'assignment',
      assignmentId: assignment.id,
      title: assignment.title,
      maxMarks: Number(assignment.max_marks),
      closed: now > assignment.due_at,
    })),
    ...manualTitles.map((title) => ({
      key: `manual:${title}`,
      kind: 'manual',
      title,
      maxMarks: Number(grades.find((grade) => grade.kind === 'manual' && grade.title === title).max_marks),
      closed: true,
    })),
  ];

  const rows = students.map((student) => {
    const own = grades.filter((grade) => grade.student_id === student.id);
    const cells = {};
    for (const column of columns) {
      if (column.kind === 'test') {
        cells[column.key] = testCell(
          own.filter((grade) => grade.test_id === column.assessmentId),
          column.closed,
        );
      } else if (column.kind === 'assignment') {
        cells[column.key] = assignmentCell(
          own.find((grade) => grade.assignment_id === column.assignmentId),
          handedIn.has(`${column.assignmentId}:${student.id}`),
          column.closed,
        );
      } else {
        const grade = own.find((item) => item.kind === 'manual' && item.title === column.title);
        cells[column.key] = grade
          ? {
              status: grade.status === 'published' ? 'published' : 'marked',
              gradeId: grade.id,
              attemptId: null,
              marks: num(grade.marks),
              maxMarks: num(grade.max_marks),
              percent: percent(num(grade.marks), num(grade.max_marks)),
            }
          : { status: 'not_recorded', gradeId: null, attemptId: null, marks: null, maxMarks: null, percent: null };
      }
    }
    return {
      student: { id: student.id, name: student.name, userCode: student.user_code },
      cells,
      overall: overall(Object.values(cells)),
    };
  });
  return { classId, columns, rows };
}

/** A gradebook cell for an assignment: marked, handed in and waiting, missing, or not due yet. */
function assignmentCell(grade, handedIn, closed) {
  if (grade) {
    return {
      status: grade.status === 'published' ? 'published' : 'marked',
      gradeId: grade.id,
      attemptId: null,
      marks: num(grade.marks),
      maxMarks: num(grade.max_marks),
      percent: percent(num(grade.marks), num(grade.max_marks)),
    };
  }
  const status = handedIn ? 'needs_marking' : closed ? 'missing' : 'not_submitted';
  return { status, gradeId: null, attemptId: null, marks: null, maxMarks: null, percent: null };
}

/**
 * A student's released results (REQ-101, 110 to 112): the best released attempt of each test,
 * and released manual marks. Unreleased work never appears here (REQ-90).
 */
export async function releasedResults(studentId) {
  const rows = await db('grades')
    .join('subject_classes', 'subject_classes.id', 'grades.class_id')
    .leftJoin('tests', 'tests.id', 'grades.test_id')
    .leftJoin('assignments', 'assignments.id', 'grades.assignment_id')
    .where({ 'grades.student_id': studentId, 'grades.status': 'published' })
    .orderBy([{ column: 'grades.published_at', order: 'desc' }, { column: 'grades.id', order: 'desc' }])
    .select(
      'grades.*',
      'subject_classes.name as class_name',
      'subject_classes.code as class_code',
      'tests.title as test_title',
      'assignments.title as assignment_title',
    );

  const best = new Map();
  for (const row of rows) {
    const key = row.kind === 'test' ? `test:${row.test_id}` : `grade:${row.id}`;
    const current = best.get(key);
    if (!current || Number(row.marks) > Number(current.marks)) best.set(key, row);
  }
  return [...best.values()].map((row) => ({
    id: row.id,
    kind: row.kind,
    title: { test: row.test_title, assignment: row.assignment_title }[row.kind] ?? row.title,
    assessmentId: row.test_id ?? null,
    assignmentId: row.assignment_id ?? null,
    attemptId: row.attempt_id ?? null,
    class: { id: row.class_id, name: row.class_name, code: row.class_code },
    marks: num(row.marks),
    maxMarks: num(row.max_marks),
    percent: percent(num(row.marks), num(row.max_marks)),
    feedback: row.feedback ?? null,
    releasedAt: row.published_at,
  }));
}

/**
 * Marks, feedback and the answer key for an attempt view. Teachers always see them; a student
 * sees them only once the grade is released (REQ-82, 90).
 */
export async function markingFor(attempt, user) {
  const grade = await db('grades').where({ attempt_id: attempt.id }).first();
  const visible = user.role !== ROLES.STUDENT || grade?.status === 'published';
  if (!grade) return { visible: false, grade: null };
  if (!visible) return { visible: false, grade: { status: 'awaiting_release' } };
  return {
    visible: true,
    grade: {
      id: grade.id,
      status: grade.status,
      marks: num(grade.marks),
      maxMarks: num(grade.max_marks),
      percent: percent(num(grade.marks), num(grade.max_marks)),
      feedback: grade.feedback ?? null,
      releasedAt: grade.published_at ?? null,
    },
  };
}

function toGrade(row) {
  return {
    id: row.id,
    kind: row.kind,
    classId: row.class_id,
    studentId: row.student_id,
    title: row.title ?? null,
    assessmentId: row.test_id ?? null,
    attemptId: row.attempt_id ?? null,
    marks: num(row.marks),
    maxMarks: num(row.max_marks),
    percent: percent(num(row.marks), num(row.max_marks)),
    feedback: row.feedback ?? null,
    status: row.status,
    releasedAt: row.published_at ?? null,
  };
}
