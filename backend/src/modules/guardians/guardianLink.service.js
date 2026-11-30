/**
 * Verified parent/guardian links (Design Spec 2.4 GuardianLink, 3.2.8.3 "Parent access").
 * A parent can only see a student after an administrator verifies and links them, and
 * removing the link cuts access immediately. These links feed the ScopeGuard; the parent
 * portal screens and result views are built on top of them by their owners.
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError, NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { paginate } from '../../lib/pagination.js';
import { ROLES } from '../access/roles.js';
import { canAdministerCampus, scopeToAdminCampuses } from '../access/scope.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as userModel from '../users/user.model.js';
import * as guardianLinkModel from './guardianLink.model.js';

async function assertLinkable(actor, { guardianId, studentId }, conn) {
  const [guardian, student] = await Promise.all([
    userModel.findById(guardianId, conn),
    userModel.findById(studentId, conn),
  ]);
  const problems = [];
  if (!guardian || !canAdministerCampus(actor, guardian.campus_id) || guardian.role !== ROLES.PARENT || guardian.status !== 'active') {
    problems.push({ path: 'guardianId', message: 'Must be an active parent/guardian account on your campuses.' });
  }
  if (!student || !canAdministerCampus(actor, student.campus_id) || student.role !== ROLES.STUDENT || student.status !== 'active') {
    problems.push({ path: 'studentId', message: 'Must be an active student account on your campuses.' });
  }
  if (problems.length > 0) {
    throw new BadRequestError('INVALID_GUARDIAN_LINK', 'This guardian link cannot be created.', problems);
  }
  return { guardian, student };
}

export async function createLink(actor, input, { ip }) {
  const id = await db.transaction(async (trx) => {
    const { student } = await assertLinkable(actor, input, trx);
    if (await guardianLinkModel.hasVerifiedLink(input.guardianId, input.studentId, trx)) {
      throw new ConflictError('LINK_EXISTS', 'This guardian is already linked to the student.');
    }
    const linkId = await guardianLinkModel.insert(
      { guardian_id: input.guardianId, student_id: input.studentId, verified_by: actor.id },
      trx,
    );
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.GUARDIAN_LINK_CREATED,
      recordType: 'guardian_link',
      recordId: linkId,
      campusId: student.campus_id,
      newValue: { guardianId: input.guardianId, studentId: input.studentId, status: 'verified' },
      ip,
    });
    return linkId;
  });
  return guardianLinkModel.toGuardianLink(await guardianLinkModel.findDetailedById(id));
}

export async function updateLink(actor, linkId, { status }, { ip }) {
  await db.transaction(async (trx) => {
    const link = await guardianLinkModel.findDetailedById(linkId, trx);
    if (!link) throw new NotFoundError('Guardian link');
    if (!canAdministerCampus(actor, link.student_campus_id)) throw new ScopeDeniedError('Guardian link');
    if (link.status === status) return;
    if (status === 'verified') {
      await assertLinkable(actor, { guardianId: link.guardian_id, studentId: link.student_id }, trx);
    }
    const updates =
      status === 'removed'
        ? { status, removed_by: actor.id, removed_at: trx.fn.now(3) }
        : { status, verified_by: actor.id, verified_at: trx.fn.now(3), removed_by: null, removed_at: null };
    try {
      await guardianLinkModel.update(linkId, updates, trx);
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      throw new ConflictError('LINK_EXISTS', 'This guardian is already linked to the student.');
    }
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.GUARDIAN_LINK_UPDATED,
      recordType: 'guardian_link',
      recordId: linkId,
      campusId: link.student_campus_id,
      oldValue: { status: link.status },
      newValue: { status },
      ip,
    });
  });
  return guardianLinkModel.toGuardianLink(await guardianLinkModel.findDetailedById(linkId));
}

/** Administrators see links on their campuses; a parent sees only their own verified links. */
export function listLinks(actor, filters) {
  const query = guardianLinkModel.detailedQuery();
  if (actor.role === ROLES.PARENT) {
    query.where({ 'guardian_links.guardian_id': actor.id, 'guardian_links.status': 'verified' });
  } else {
    scopeToAdminCampuses(query, actor, 'student.campus_id');
    if (filters.guardianId) query.where('guardian_links.guardian_id', filters.guardianId);
    if (filters.studentId) query.where('guardian_links.student_id', filters.studentId);
    if (filters.campusId) query.where('student.campus_id', filters.campusId);
    if (filters.status) query.where('guardian_links.status', filters.status);
  }
  return paginate(query, filters, {
    orderBy: [{ column: 'student.name' }, { column: 'guardian_links.id' }],
    map: guardianLinkModel.toGuardianLink,
  });
}
