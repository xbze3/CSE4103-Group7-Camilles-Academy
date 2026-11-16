/**
 * Campus views (Design Spec 3.2.2.2). The four campuses are fixed reference data; this
 * service only reads them, always limited to the caller's authorised campuses.
 */
import { NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { adminCampusIds, canAdministerCampus } from '../access/scope.service.js';
import * as classModel from '../classes/class.model.js';
import * as userModel from '../users/user.model.js';
import * as campusModel from './campus.model.js';

const EMPTY_COUNTS = Object.freeze({
  students: 0,
  teachers: 0,
  parents: 0,
  admins: 0,
  activeClasses: 0,
  archivedClasses: 0,
  activeEnrollments: 0,
});

export async function listCampuses(actor) {
  const scope = adminCampusIds(actor);
  const campuses = (await campusModel.listAll()).filter((row) => scope === null || scope.includes(row.id));
  const counts = await campusModel.countsByCampus(campuses.map((row) => row.id));
  return campuses.map((row) => ({ ...campusModel.toCampus(row), counts: counts.get(row.id) ?? EMPTY_COUNTS }));
}

/** One campus with its counts, active teachers and classes (SRS 4.4.2, stimulus 2). */
export async function getCampusOverview(actor, campusId, { academicPeriod } = {}) {
  const campus = await campusModel.findById(campusId);
  if (!campus) throw new NotFoundError('Campus');
  if (!canAdministerCampus(actor, campus.id)) throw new ScopeDeniedError('Campus');

  const classQuery = classModel.withEnrollmentCount(classModel.baseQuery()).where('subject_classes.campus_id', campus.id);
  if (academicPeriod) classQuery.where('subject_classes.academic_period', academicPeriod);

  const [counts, teachers, classes] = await Promise.all([
    campusModel.countsByCampus([campus.id]),
    userModel
      .listQuery()
      .where({ 'users.campus_id': campus.id, 'users.role': 'teacher', 'users.status': 'active' })
      .orderBy('users.name'),
    classQuery.orderBy([{ column: 'subject_classes.academic_period', order: 'desc' }, 'subject_classes.code']),
  ]);

  return {
    campus: campusModel.toCampus(campus),
    counts: counts.get(campus.id) ?? EMPTY_COUNTS,
    teachers: teachers.map(userModel.toUser),
    classes: classes.map(classModel.toClass),
  };
}

/** Consolidated four-campus figures for academy-wide administrators (REQ-24). */
export async function getAcademyOverview() {
  const campuses = await campusModel.listAll();
  const counts = await campusModel.countsByCampus(null);
  const perCampus = campuses.map((row) => ({
    ...campusModel.toCampus(row),
    counts: counts.get(row.id) ?? EMPTY_COUNTS,
  }));
  const totals = { ...EMPTY_COUNTS };
  for (const campus of perCampus) {
    for (const key of Object.keys(totals)) totals[key] += campus.counts[key];
  }
  return { campuses: perCampus, totals };
}
