/**
 * ScopeGuard (Design Spec 3.2.1.2): answers "is this campus, class or student theirs?".
 *
 * Role checks (permissions.js) run first and decide what kind of action a user may take.
 * The functions here then decide whether a specific record is inside the user's scope:
 *   - academy-wide administrators: all four campuses
 *   - campus administrators: their primary campus plus campuses granted with access role "admin"
 *   - teachers: classes assigned to them, on their own campus or a campus granted as "teacher"
 *   - students: classes they are actively enrolled in
 *   - parents: students they have a verified guardian link to
 *
 * Records outside scope raise ScopeDeniedError, which responds exactly like "not found" so
 * that changing an identifier in a request reveals nothing about other campuses' data.
 * Every service uses these checks; individual route handlers never re-implement them.
 */
import { db } from '../../db/knex.js';
import { ConflictError, ForbiddenError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import * as classModel from '../classes/class.model.js';
import * as enrollmentModel from '../enrollments/enrollment.model.js';
import * as guardianLinkModel from '../guardians/guardianLink.model.js';
import * as userModel from '../users/user.model.js';
import { ROLES } from './roles.js';

export function isAcademyAdmin(user) {
  return user?.role === ROLES.ADMIN && user.academyWide === true;
}

/** Campuses a user may act on in a given capacity (primary campus plus explicit grants). */
export function campusIdsFor(user, accessRole) {
  const ids = new Set([user.campusId]);
  for (const grant of user.campusAccess ?? []) {
    if (grant.accessRole === accessRole) ids.add(grant.campusId);
  }
  return [...ids];
}

/** `null` means every campus; otherwise the list of campus ids this admin may manage. */
export function adminCampusIds(user) {
  if (user?.role !== ROLES.ADMIN) return [];
  if (isAcademyAdmin(user)) return null;
  return campusIdsFor(user, ROLES.ADMIN);
}

export function canAdministerCampus(user, campusId) {
  const ids = adminCampusIds(user);
  return ids === null || ids.includes(Number(campusId));
}

/** Restricts a query to the caller's administrable campuses via the given campus column. */
export function scopeToAdminCampuses(query, user, column) {
  const ids = adminCampusIds(user);
  if (ids === null) return query;
  if (ids.length === 0) return query.whereRaw('1 = 0');
  return query.whereIn(column, ids);
}

/** For writes that target a campus (create a user or class there, move a record there). */
export function assertCanAdministerCampus(user, campusId) {
  if (!canAdministerCampus(user, campusId)) {
    throw new ForbiddenError('That campus is outside your authorised campuses.', 'CAMPUS_OUT_OF_SCOPE');
  }
}

export function teacherCanTeachOnCampus(teacher, campusId) {
  return campusIdsFor(teacher, ROLES.TEACHER).includes(Number(campusId));
}

/**
 * Loads a class and checks the caller may use it in the given mode:
 *   'manage' - administrators of the class's campus
 *   'teach'  - the above, or the assigned teacher (with campus authorisation)
 *   'view'   - the above, or a student actively enrolled in the class
 * Returns the class in API shape.
 */
export async function getAuthorizedClass(user, classId, mode, conn = db) {
  const row = await classModel.findById(classId, conn);
  if (!row) throw new NotFoundError('Class');
  if (!(await classAllows(user, row, mode, conn))) {
    throw new ScopeDeniedError('Class');
  }
  return classModel.toClass(row);
}

async function classAllows(user, classRow, mode, conn) {
  if (user.role === ROLES.ADMIN) return canAdministerCampus(user, classRow.campus_id);
  if (mode === 'manage') return false;
  if (user.role === ROLES.TEACHER) {
    return classRow.teacher_id === user.id && teacherCanTeachOnCampus(user, classRow.campus_id);
  }
  if (mode === 'view' && user.role === ROLES.STUDENT) {
    return enrollmentModel.isActivelyEnrolled(user.id, classRow.id, conn);
  }
  return false;
}

/** Boolean form for services that filter rather than reject. */
export async function canAccessClass(user, classId, mode, conn = db) {
  const row = await classModel.findById(classId, conn);
  return Boolean(row) && classAllows(user, row, mode, conn);
}

/**
 * Whether the caller may see a student's records:
 * the student themself, an administrator of the student's campus, a teacher of a class the
 * student is actively enrolled in, or a guardian with a verified link.
 */
export async function canViewStudent(user, studentId, conn = db) {
  const id = Number(studentId);
  if (user.role === ROLES.STUDENT) return user.id === id;
  const student = await userModel.findById(id, conn);
  if (!student || student.role !== ROLES.STUDENT) return false;
  if (user.role === ROLES.ADMIN) return canAdministerCampus(user, student.campus_id);
  if (user.role === ROLES.PARENT) return guardianLinkModel.hasVerifiedLink(user.id, id, conn);
  if (user.role === ROLES.TEACHER) {
    const teachingCampuses = campusIdsFor(user, ROLES.TEACHER);
    const shared = await conn('enrollments')
      .join('subject_classes', 'subject_classes.id', 'enrollments.class_id')
      .where({
        'enrollments.student_id': id,
        'enrollments.status': 'active',
        'subject_classes.teacher_id': user.id,
      })
      .whereIn('subject_classes.campus_id', teachingCampuses)
      .first('enrollments.id');
    return Boolean(shared);
  }
  return false;
}

export async function assertCanViewStudent(user, studentId, conn = db) {
  if (!(await canViewStudent(user, studentId, conn))) {
    throw new ScopeDeniedError('Student');
  }
}

/** Loads any user an administrator may manage (by the user's primary campus). */
export async function getAdministrableUser(actor, userId, conn = db, { forUpdate = false } = {}) {
  const row = forUpdate
    ? await userModel.findByIdForUpdate(userId, conn)
    : await userModel.findById(userId, conn);
  if (!row) throw new NotFoundError('User');
  if (!canAdministerCampus(actor, row.campus_id)) throw new ScopeDeniedError('User');
  return row;
}

/** Archived classes are read-only (Design Spec 3.2.3.3). */
export function assertClassWritable(cls) {
  if (cls.status === 'archived') {
    throw new ConflictError('CLASS_ARCHIVED', 'This class is archived and can no longer be changed.');
  }
}
