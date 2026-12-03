/**
 * AssignmentService (Design Spec 3.2.6; SRS F11, F13). Class teachers set assignments;
 * enrolled students upload their work; teachers download, mark and release it.
 * The shapes follow the frontend contract in frontend/src/lib/contracts/assignments.ts.
 */
import { db } from '../../db/knex.js';
import { ConflictError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { acceptFile, sendStored } from '../../lib/uploads.js';
import { ROLES } from '../access/roles.js';
import { assertClassWritable, canAccessClass } from '../access/scope.service.js';
import { ACTIVITY, record as recordActivity } from '../activity/activity.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as classModel from '../classes/class.model.js';
import * as notifications from '../communication/notification.service.js';
import * as enrollmentModel from '../enrollments/enrollment.model.js';
import { assertValidMarks } from '../grading/grading.rules.js';

const num = (value) => (value == null ? null : Number(value));

export function toAssignment(row) {
  return {
    id: row.id,
    classId: row.class_id,
    title: row.title,
    instructions: row.instructions,
    dueAt: row.due_at,
    maxMarks: Number(row.max_marks),
    allowLate: Boolean(row.allow_late),
    allowResubmission: Boolean(row.allow_resubmission),
    status: row.status,
    createdAt: row.created_at,
  };
}

/** Students never see marks or feedback before release (REQ-90). */
function toSubmission(row, grade, { hideUnreleased }) {
  const released = grade?.status === 'published';
  const showMarks = grade && (released || !hideUnreleased);
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    studentName: row.student_name,
    fileName: row.file_name,
    fileSize: row.file_size,
    submittedAt: row.submitted_at,
    late: Boolean(row.late),
    version: row.version,
    marks: showMarks ? num(grade.marks) : null,
    feedback: showMarks ? (grade.feedback ?? null) : null,
    released: Boolean(released),
  };
}

const EDITABLE = {
  title: 'title',
  instructions: 'instructions',
  dueAt: 'due_at',
  maxMarks: 'max_marks',
  allowLate: 'allow_late',
  allowResubmission: 'allow_resubmission',
  status: 'status',
};

/** Teachers and administrators see drafts; students see published assignments (REQ-70). */
export async function listAssignments(user, classId) {
  const query = db('assignments').where({ class_id: classId });
  if (user.role === ROLES.STUDENT) query.where({ status: 'published' });
  const rows = await query.orderBy([{ column: 'due_at' }, { column: 'id' }]);
  return rows.map(toAssignment);
}

export async function createAssignment(actor, cls, input) {
  assertClassWritable(cls);
  const values = { class_id: cls.id, created_by: actor.id };
  for (const [field, column] of Object.entries(EDITABLE)) values[column] = input[field];
  const [id] = await db('assignments').insert(values);
  return toAssignment(await db('assignments').where({ id }).first());
}

/** The reserved route carries the assignment id in the body: PATCH /classes/:classId/assignments. */
export async function updateAssignment(cls, { id, ...changes }) {
  assertClassWritable(cls);
  const assignment = await db('assignments').where({ id, class_id: cls.id }).first();
  if (!assignment) throw new NotFoundError('Assignment');
  if (changes.status === 'draft' && assignment.status === 'published') {
    const submitted = await db('assignment_submissions').where({ assignment_id: id }).first('id');
    if (submitted) throw new ConflictError('HAS_SUBMISSIONS', 'Students have already handed in work, so this assignment must stay published.');
  }
  if (changes.maxMarks !== undefined) {
    const above = await db('grades').where({ assignment_id: id }).where('marks', '>', changes.maxMarks).first('id');
    if (above) throw new ConflictError('MARKS_ABOVE_MAXIMUM', 'Some work already has more marks than the new maximum.');
  }
  const columns = { updated_at: new Date() };
  for (const [field, column] of Object.entries(EDITABLE)) {
    if (changes[field] !== undefined) columns[column] = changes[field];
  }
  await db('assignments').where({ id }).update(columns);
  if (changes.maxMarks !== undefined) await db('grades').where({ assignment_id: id }).update({ max_marks: changes.maxMarks });
  return toAssignment(await db('assignments').where({ id }).first());
}

/**
 * A student hands in work (REQ-71, 72, 75). Late work only when the teacher allows it; a second
 * upload only when resubmission is allowed and the work has not been marked yet. Every version
 * is kept.
 */
export async function submitWork(student, assignmentId, file) {
  const result = await db.transaction(async (trx) => {
    const assignment = await trx('assignments').where({ id: assignmentId }).first().forUpdate();
    if (!assignment || assignment.status !== 'published') throw new NotFoundError('Assignment');
    if (!(await enrollmentModel.isActivelyEnrolled(student.id, assignment.class_id, trx))) throw new ScopeDeniedError('Assignment');
    assertClassWritable(await classModel.findRawById(assignment.class_id, trx));

    const now = new Date();
    const late = now > assignment.due_at;
    if (late && !assignment.allow_late) {
      throw new ConflictError('LATE_NOT_ALLOWED', 'The deadline has passed and this assignment does not accept late work.');
    }
    const previous = await trx('assignment_submissions')
      .where({ assignment_id: assignment.id, student_id: student.id })
      .orderBy('version', 'desc')
      .first();
    if (previous) {
      const grade = await trx('grades').where({ assignment_id: assignment.id, student_id: student.id }).first('id');
      if (grade) throw new ConflictError('ALREADY_MARKED', 'Your work has been marked, so it cannot be replaced.');
      if (!assignment.allow_resubmission) {
        throw new ConflictError('ALREADY_SUBMITTED', 'You have already submitted this assignment, and resubmitting is not allowed.');
      }
    }
    const stored = await acceptFile(file, `submissions/${assignment.id}`);
    const [id] = await trx('assignment_submissions').insert({
      assignment_id: assignment.id,
      student_id: student.id,
      version: (previous?.version ?? 0) + 1,
      stored_path: stored.storedPath,
      file_name: stored.originalName,
      file_size: stored.size,
      mime_type: stored.mimeType,
      submitted_at: now,
      late,
    });
    await recordActivity(trx, ACTIVITY.ASSIGNMENT_SUBMITTED, { studentId: student.id, classId: assignment.class_id, recordId: id, at: now });
    return id;
  });
  const row = await submissionQuery().where('assignment_submissions.id', result).first();
  return toSubmission(row, null, { hideUnreleased: true });
}

/** Teacher: every student's latest version (REQ-73, 74). Student: their own only (REQ-76). */
export async function listSubmissions(user, assignmentId) {
  const assignment = await db('assignments').where({ id: assignmentId }).first();
  if (!assignment) throw new NotFoundError('Assignment');
  const isStudent = user.role === ROLES.STUDENT;
  if (isStudent) {
    if (assignment.status !== 'published' || !(await enrollmentModel.isActivelyEnrolled(user.id, assignment.class_id))) {
      throw new ScopeDeniedError('Assignment');
    }
  } else if (!(await canAccessClass(user, assignment.class_id, 'teach'))) {
    throw new ScopeDeniedError('Assignment');
  }

  const query = submissionQuery()
    .where('assignment_submissions.assignment_id', assignment.id)
    .whereRaw(
      'assignment_submissions.version = (SELECT MAX(s2.version) FROM assignment_submissions s2 WHERE s2.assignment_id = assignment_submissions.assignment_id AND s2.student_id = assignment_submissions.student_id)',
    )
    .orderBy('users.name');
  if (isStudent) query.where('assignment_submissions.student_id', user.id);
  const [rows, grades] = await Promise.all([query, db('grades').where({ assignment_id: assignment.id })]);
  const gradeByStudent = new Map(grades.map((grade) => [grade.student_id, grade]));
  return rows.map((row) => toSubmission(row, gradeByStudent.get(row.student_id), { hideUnreleased: isStudent }));
}

/** The student who submitted it, the class teacher and campus administrators (REQ-74, 76). */
export async function downloadSubmission(user, submissionId, res) {
  const row = await db('assignment_submissions')
    .join('assignments', 'assignments.id', 'assignment_submissions.assignment_id')
    .where('assignment_submissions.id', submissionId)
    .first('assignment_submissions.*', 'assignments.class_id');
  if (!row) throw new NotFoundError('Submission');
  const allowed = user.role === ROLES.STUDENT ? row.student_id === user.id : await canAccessClass(user, row.class_id, 'teach');
  if (!allowed) throw new ScopeDeniedError('Submission');
  await sendStored(res, { storedPath: row.stored_path, originalName: row.file_name, mimeType: row.mime_type });
}

/**
 * Marks and feedback for a student's work (REQ-84 to 88), saved unreleased. Changing marks that
 * already existed goes into the grade history and the audit log (REQ-91, 97).
 */
export async function gradeSubmission(actor, submissionId, { marks, feedback }, { ip }) {
  await db.transaction(async (trx) => {
    const submission = await trx('assignment_submissions').where({ id: submissionId }).first();
    if (!submission) throw new NotFoundError('Submission');
    const assignment = await trx('assignments').where({ id: submission.assignment_id }).first().forUpdate();
    if (!(await canAccessClass(actor, assignment.class_id, 'teach', trx))) throw new ScopeDeniedError('Submission');
    const cls = await classModel.findRawById(assignment.class_id, trx);
    assertClassWritable(cls);
    assertValidMarks(marks, Number(assignment.max_marks), 'marks');

    const now = new Date();
    const existing = await trx('grades').where({ assignment_id: assignment.id, student_id: submission.student_id }).first().forUpdate();
    const values = { marks, feedback: feedback ?? null, graded_by: actor.id, graded_at: now, updated_at: now };
    if (!existing) {
      await trx('grades').insert({
        ...values,
        class_id: assignment.class_id,
        student_id: submission.student_id,
        kind: 'assignment',
        assignment_id: assignment.id,
        max_marks: assignment.max_marks,
        status: 'marked',
      });
      return;
    }
    await trx('grades').where({ id: existing.id }).update(values);
    const oldMarks = num(existing.marks);
    if (oldMarks !== marks || (existing.feedback ?? null) !== (feedback ?? null)) {
      await trx('grade_history').insert({
        grade_id: existing.id,
        old_marks: oldMarks,
        new_marks: marks,
        old_feedback: existing.feedback ?? null,
        new_feedback: feedback ?? null,
        changed_by: actor.id,
      });
    }
    if (oldMarks !== marks) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.GRADE_CHANGED,
        recordType: 'grade',
        recordId: existing.id,
        campusId: cls.campus_id,
        oldValue: { marks: oldMarks },
        newValue: { marks },
        ip,
      });
    }
  });
  const row = await submissionQuery().where('assignment_submissions.id', submissionId).first();
  const grade = await db('grades').where({ assignment_id: row.assignment_id, student_id: row.student_id }).first();
  return toSubmission(row, grade, { hideUnreleased: false });
}

/** Makes marked work visible to the students and their parents (REQ-89). */
export async function releaseMarks(actor, assignmentId, { ip }) {
  return db.transaction(async (trx) => {
    const assignment = await trx('assignments').where({ id: assignmentId }).first();
    if (!assignment) throw new NotFoundError('Assignment');
    if (!(await canAccessClass(actor, assignment.class_id, 'teach', trx))) throw new ScopeDeniedError('Assignment');
    const cls = await classModel.findRawById(assignment.class_id, trx);
    assertClassWritable(cls);
    const now = new Date();
    const releasing = await trx('grades').where({ assignment_id: assignment.id, status: 'marked' }).pluck('student_id');
    const released = await trx('grades')
      .where({ assignment_id: assignment.id, status: 'marked' })
      .update({ status: 'published', published_by: actor.id, published_at: now, updated_at: now });
    await notifications.resultsReleased(
      trx,
      releasing.map((studentId) => ({ studentId, title: assignment.title, studentLink: `/classes/${assignment.class_id}?tab=assignments` })),
    );
    if (released > 0) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.GRADES_PUBLISHED,
        recordType: 'assignment',
        recordId: assignment.id,
        campusId: cls.campus_id,
        newValue: { released },
        ip,
      });
    }
    return { released };
  });
}

function submissionQuery() {
  return db('assignment_submissions')
    .join('users', 'users.id', 'assignment_submissions.student_id')
    .select('assignment_submissions.*', 'users.name as student_name');
}
