/**
 * Academic performance reports (SRS F15, REQ-100 to REQ-107).
 *
 * A report covers one or more students and, for each, the classes in the filter with every
 * test, assignment and class mark from the gradebook. Only released marks are final and count
 * towards the summaries; marked-but-unreleased and unmarked work is shown as "not final", and
 * work missing after its deadline as "missing", so nothing incomplete passes for a final grade
 * (REQ-106). Students and parents only ever see released marks (REQ-107).
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ScopeDeniedError } from '../../lib/errors.js';
import { ROLES } from '../access/roles.js';
import { campusIdsFor, canAccessClass, canViewStudent, scopeToAdminCampuses } from '../access/scope.service.js';
import { gradebook } from '../grading/grading.service.js';
import { percent } from '../grading/grading.rules.js';

export const MAX_STUDENTS = 200;

/** Builds the report the caller is allowed to see for these filters. */
export async function buildReport(user, filters, now = new Date()) {
  const enrolments = await scopedEnrolments(user, filters);
  if (enrolments.length === 0) {
    throw new BadRequestError('NOTHING_TO_REPORT', 'No students match these filters within your access.');
  }
  const studentIds = [...new Set(enrolments.map((row) => row.student_id))];
  if (studentIds.length > MAX_STUDENTS) {
    throw new BadRequestError('REPORT_TOO_LARGE', `This would cover ${studentIds.length} students. Narrow the filters to ${MAX_STUDENTS} or fewer.`);
  }
  const staff = user.role === ROLES.ADMIN || user.role === ROLES.TEACHER;
  const books = new Map();
  for (const classId of new Set(enrolments.map((row) => row.class_id))) books.set(classId, await gradebook(classId, now));

  const students = studentIds.map((studentId) => {
    const own = enrolments.filter((row) => row.student_id === studentId);
    const classes = own.map((row) => {
      const book = books.get(row.class_id);
      const bookRow = book.rows.find((item) => item.student.id === studentId);
      const items = book.columns
        .map((column) => toItem(column, bookRow?.cells[column.key], staff))
        .filter(Boolean);
      return {
        class: { id: row.class_id, code: row.class_code, name: row.class_name, subject: row.subject, academicPeriod: row.academic_period, teacher: row.teacher_name },
        items,
        summary: summarise(items),
      };
    });
    const all = classes.flatMap((entry) => entry.items);
    return {
      student: { id: studentId, name: own[0].student_name, userCode: own[0].user_code, campus: own[0].campus_name },
      classes,
      overall: summarise(all),
    };
  });

  return {
    generatedAt: now,
    generatedBy: user.name,
    filters: {
      studentId: filters.studentId ?? null,
      classId: filters.classId ?? null,
      campusId: filters.campusId ?? null,
      academicPeriod: filters.academicPeriod ?? null,
    },
    includesUnreleased: staff,
    incomplete: students.some((entry) => entry.overall.notFinal > 0 || entry.overall.missing > 0),
    students,
  };
}

/** One line of a report, or null when the work is not due yet or has nothing to show. */
function toItem(column, cell, staff) {
  if (!cell) return null;
  const base = { kind: column.kind, title: column.title, maxMarks: column.maxMarks };
  if (cell.status === 'published') return { ...base, status: 'final', marks: cell.marks, percent: cell.percent };
  if (!staff) return null;
  if (cell.status === 'marked') return { ...base, status: 'not_final', marks: cell.marks, percent: cell.percent, note: 'Marked, not released' };
  if (cell.status === 'needs_marking') return { ...base, status: 'not_final', marks: null, percent: null, note: 'Still being marked' };
  if (cell.status === 'missing') return { ...base, status: 'missing', marks: null, percent: null, note: 'Nothing handed in by the deadline' };
  return null;
}

/** Percentages from final marks only (REQ-103, 106). */
function summarise(items) {
  const final = items.filter((item) => item.status === 'final');
  const marks = final.reduce((sum, item) => sum + item.marks, 0);
  const max = final.reduce((sum, item) => sum + item.maxMarks, 0);
  return {
    percent: final.length > 0 ? percent(marks, max) : null,
    final: final.length,
    notFinal: items.filter((item) => item.status === 'not_final').length,
    missing: items.filter((item) => item.status === 'missing').length,
  };
}

/**
 * Active enrolments within the caller's access, narrowed by the filters (REQ-102, 107).
 * Students see themselves, parents their verified children, teachers the students of their
 * classes, administrators their campuses.
 */
async function scopedEnrolments(user, { studentId, classId, campusId, academicPeriod }) {
  const query = db('enrollments')
    .join('subject_classes', 'subject_classes.id', 'enrollments.class_id')
    .join('users as student', 'student.id', 'enrollments.student_id')
    .join('users as teacher', 'teacher.id', 'subject_classes.teacher_id')
    .join('campuses', 'campuses.id', 'student.campus_id')
    .where('enrollments.status', 'active')
    .orderBy([{ column: 'student.name' }, { column: 'subject_classes.name' }])
    .select(
      'enrollments.student_id',
      'enrollments.class_id',
      'student.name as student_name',
      'student.user_code',
      'campuses.name as campus_name',
      'subject_classes.code as class_code',
      'subject_classes.name as class_name',
      'subject_classes.subject',
      'subject_classes.academic_period',
      'teacher.name as teacher_name',
    );

  if (user.role === ROLES.STUDENT) {
    if (studentId && studentId !== user.id) throw new ScopeDeniedError('Student');
    query.where('enrollments.student_id', user.id);
  } else if (user.role === ROLES.PARENT) {
    if (!studentId) throw new BadRequestError('STUDENT_REQUIRED', 'Choose your child.', [{ path: 'studentId', message: 'Choose your child.' }]);
    if (!(await canViewStudent(user, studentId))) throw new ScopeDeniedError('Student');
    query.where('enrollments.student_id', studentId);
  } else {
    // A teacher's scope is already their own classes; an administrator's can be the whole academy.
    if (user.role === ROLES.ADMIN && !studentId && !classId && !campusId) {
      throw new BadRequestError('FILTER_REQUIRED', 'Choose a student, a class or a campus.', [{ path: 'classId', message: 'Choose a student, a class or a campus.' }]);
    }
    if (user.role === ROLES.TEACHER) {
      query.where('subject_classes.teacher_id', user.id).whereIn('subject_classes.campus_id', campusIdsFor(user, ROLES.TEACHER));
    } else {
      scopeToAdminCampuses(query, user, 'subject_classes.campus_id');
    }
    if (classId && !(await canAccessClass(user, classId, 'teach'))) throw new ScopeDeniedError('Class');
    if (studentId && !(await canViewStudent(user, studentId))) throw new ScopeDeniedError('Student');
    if (studentId) query.where('enrollments.student_id', studentId);
    if (classId) query.where('enrollments.class_id', classId);
    if (campusId) query.where('subject_classes.campus_id', campusId);
  }
  if (academicPeriod) query.where('subject_classes.academic_period', academicPeriod);
  return query;
}
