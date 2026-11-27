/**
 * AssessmentService (Design Spec 3.2.5): class teachers create, edit, publish and close
 * online tests; students list the published tests of the classes they are enrolled in.
 * Attempts, saving answers and marking build on this in the next phase.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { assertClassWritable, canAccessClass, getAuthorizedClass } from '../access/scope.service.js';
import { getSetting } from '../admin/settings.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as classModel from '../classes/class.model.js';
import * as assessmentModel from './assessment.model.js';
import { AssessmentRules } from './assessment.rules.js';
import * as questionModel from './question.model.js';

/** API field -> `tests` column, for the fields a teacher sets directly. */
const EDITABLE_COLUMNS = Object.freeze({
  title: 'title',
  instructions: 'instructions',
  timeLimitMinutes: 'time_limit_minutes',
  attemptLimit: 'attempt_limit',
  opensAt: 'opens_at',
  closesAt: 'closes_at',
});

export async function createAssessment(input, { actor, ip }) {
  const attemptLimit = input.attemptLimit ?? (await getSetting('defaultAttemptLimit'));
  const id = await db.transaction(async (trx) => {
    const cls = await getAuthorizedClass(actor, input.classId, 'teach', trx);
    assertClassWritable(cls);
    const testId = await assessmentModel.insert(
      { ...toColumns(input), class_id: cls.id, attempt_limit: attemptLimit, created_by: actor.id },
      trx,
    );
    await questionModel.replaceForTest(testId, input.questions, trx);
    await recordChange(trx, AUDIT_EVENTS.ASSESSMENT_CREATED, {
      actor,
      ip,
      testId,
      campusId: cls.campus.id,
      after: await loadRules(testId, trx),
    });
    return testId;
  });
  return getAssessment(actor, id);
}

/** Full teacher view, questions and answer keys included. */
export async function getAssessment(actor, testId) {
  const { test } = await loadForTeacher(actor, testId, db);
  const [row, questions] = await Promise.all([
    assessmentModel.findById(test.id),
    questionModel.findByTestId(test.id),
  ]);
  return { ...assessmentModel.toAssessment(row), questions };
}

/** All tests of a class the caller teaches or administers. Scope is checked by the route. */
export async function listClassAssessments(classId, { status }) {
  const query = assessmentModel.baseQuery().where('tests.class_id', classId);
  if (status) query.where('tests.status', status);
  const rows = await query.orderBy([
    { column: 'tests.created_at', order: 'desc' },
    { column: 'tests.id', order: 'desc' },
  ]);
  const now = new Date();
  return rows.map((row) => assessmentModel.toAssessment(row, now));
}

/**
 * Edits a test. Drafts can change freely. A published test must stay publishable, and
 * once it opens its questions and opening date are fixed (REQ-57).
 */
export async function updateAssessment(actor, testId, changes, { ip }) {
  const now = new Date();
  await db.transaction(async (trx) => {
    const { test, cls } = await loadForTeacher(actor, testId, trx, { forUpdate: true });
    assertClassWritable(cls);
    const before = new AssessmentRules(test, await questionModel.findByTestId(test.id, trx));
    before.assertCanChange(changes, now);

    const columns = toColumns(changes);
    if (Object.keys(columns).length > 0) await assessmentModel.update(test.id, columns, trx);
    if (changes.questions) await questionModel.replaceForTest(test.id, changes.questions, trx);

    const after = await loadRules(test.id, trx);
    if (test.status === 'published') assertPublishable(after, now);
    await recordChange(trx, AUDIT_EVENTS.ASSESSMENT_UPDATED, {
      actor,
      ip,
      testId: test.id,
      campusId: cls.campus_id,
      before,
      after,
    });
  });
  return getAssessment(actor, testId);
}

/** Publishes a draft (REQ-55). Every problem is reported together. */
export async function publishAssessment(actor, testId, dates, { ip }) {
  const now = new Date();
  await db.transaction(async (trx) => {
    const { test, cls } = await loadForTeacher(actor, testId, trx, { forUpdate: true });
    assertClassWritable(cls);
    if (test.status !== 'draft') {
      throw new ConflictError('ALREADY_PUBLISHED', 'This test has already been published.');
    }
    const schedule = {
      opens_at: dates.opensAt ?? test.opens_at ?? now,
      closes_at: dates.closesAt ?? test.closes_at,
    };
    const published = new AssessmentRules(
      { ...test, ...schedule, status: 'published' },
      await questionModel.findByTestId(test.id, trx),
    );
    assertPublishable(published, now);
    await assessmentModel.update(
      test.id,
      { ...schedule, status: 'published', published_at: now, published_by: actor.id },
      trx,
    );
    await recordChange(trx, AUDIT_EVENTS.ASSESSMENT_PUBLISHED, {
      actor,
      ip,
      testId: test.id,
      campusId: cls.campus_id,
      after: published,
    });
  });
  return getAssessment(actor, testId);
}

/** Closes a published test before its closing date. Closed tests are read-only. */
export async function closeAssessment(actor, testId, { ip }) {
  await db.transaction(async (trx) => {
    const { test, cls } = await loadForTeacher(actor, testId, trx, { forUpdate: true });
    assertClassWritable(cls);
    if (test.status === 'draft') throw new ConflictError('NOT_PUBLISHED', 'Only a published test can be closed.');
    if (test.status === 'closed') throw new ConflictError('ALREADY_CLOSED', 'This test is already closed.');
    // Phase 2: attempts still in progress must be submitted here as well.
    await assessmentModel.update(test.id, { status: 'closed', closed_at: trx.fn.now(3), closed_by: actor.id }, trx);
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.ASSESSMENT_CLOSED,
      recordType: 'test',
      recordId: test.id,
      campusId: cls.campus_id,
      oldValue: { status: test.status },
      newValue: { status: 'closed' },
      ip,
    });
  });
  return getAssessment(actor, testId);
}

/** Published tests of the student's active enrolments (REQ-58). Drafts never appear. */
export async function listMyAssessments(student, { availability }) {
  const rows = await assessmentModel
    .baseQuery()
    .join('enrollments', 'enrollments.class_id', 'tests.class_id')
    .where({ 'enrollments.student_id': student.id, 'enrollments.status': 'active' })
    .whereIn('tests.status', ['published', 'closed'])
    .orderBy([{ column: 'tests.closes_at' }, { column: 'tests.id' }]);
  const now = new Date();
  const assessments = rows.map((row) => assessmentModel.toStudentAssessment(row, now));
  if (availability === 'all') return assessments;
  return assessments.filter((assessment) => assessment.availability === availability);
}

/**
 * Loads a test for its class teacher or the class's campus administrators. A test in
 * another teacher's class answers 404, like one that does not exist.
 */
async function loadForTeacher(actor, testId, conn, { forUpdate = false } = {}) {
  const test = await assessmentModel.findRawById(testId, conn, { forUpdate });
  if (!test) throw new NotFoundError('Assessment');
  if (!(await canAccessClass(actor, test.class_id, 'teach', conn))) throw new ScopeDeniedError('Assessment');
  const cls = await classModel.findRawById(test.class_id, conn);
  return { test, cls };
}

async function loadRules(testId, conn) {
  const [test, questions] = await Promise.all([
    assessmentModel.findRawById(testId, conn),
    questionModel.findByTestId(testId, conn),
  ]);
  return new AssessmentRules(test, questions);
}

function assertPublishable(rules, now) {
  const problems = rules.publishProblems(now);
  if (problems.length > 0) {
    throw new BadRequestError('NOT_PUBLISHABLE', 'The test is not ready to publish. Fix the problems listed.', problems);
  }
}

function recordChange(trx, eventType, { actor, ip, testId, campusId, before, after }) {
  return recordAudit(trx, {
    actorId: actor.id,
    eventType,
    recordType: 'test',
    recordId: testId,
    campusId,
    oldValue: before?.snapshot(),
    newValue: after?.snapshot(),
    ip,
  });
}

function toColumns(input) {
  const columns = {};
  for (const [field, column] of Object.entries(EDITABLE_COLUMNS)) {
    if (input[field] !== undefined) columns[column] = input[field];
  }
  return columns;
}
