/**
 * UserService (Design Spec 3.2.2): account creation, updates, deactivation, password resets
 * and cross-campus access grants. Accounts are never deleted (REQ-6, SRS 5.5).
 */
import { db } from '../../db/knex.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { paginate } from '../../lib/pagination.js';
import { generateTemporaryPassword, hashPassword } from '../../lib/password.js';
import { ROLES } from '../access/roles.js';
import {
  assertCanAdministerCampus,
  getAdministrableUser,
  isAcademyAdmin,
  scopeToAdminCampuses,
} from '../access/scope.service.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';
import * as sessionModel from '../auth/session.model.js';
import * as campusModel from '../campuses/campus.model.js';
import * as campusAccessModel from './campusAccess.model.js';
import * as userModel from './user.model.js';
import { formatUserCode } from './userCode.js';

/** Only four-campus administrators may create, edit or promote administrator accounts. */
function assertCanManageRole(actor, role) {
  if (role === ROLES.ADMIN && !isAcademyAdmin(actor)) {
    throw new ForbiddenError('Only academy-wide administrators can manage administrator accounts.');
  }
}

async function requireCampus(campusId, conn) {
  const campus = await campusModel.findById(campusId, conn);
  if (!campus) {
    throw new BadRequestError('INVALID_CAMPUS', 'The selected campus does not exist.', [
      { path: 'campusId', message: 'Unknown campus.' },
    ]);
  }
  return campus;
}

export async function createUser(input, { actor, ip }) {
  assertCanAdministerCampus(actor, input.campusId);
  assertCanManageRole(actor, input.role);
  if (input.academyWide && input.role !== ROLES.ADMIN) {
    throw new BadRequestError('INVALID_ACADEMY_WIDE', 'Only administrators can have academy-wide access.');
  }

  const temporaryPassword = input.temporaryPassword ?? generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const userId = await db.transaction(async (trx) => {
    const campus = await requireCampus(input.campusId, trx);
    if (await userModel.emailTaken(input.email, { conn: trx })) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists.');
    }
    const year = new Date().getUTCFullYear();
    const sequence = await userModel.nextUserSequence({ campusId: campus.id, role: input.role, year }, trx);
    const id = await userModel.insert(
      {
        user_code: formatUserCode({ campusCode: campus.code, role: input.role, year, sequence }),
        campus_id: campus.id,
        name: input.name,
        email: input.email,
        password_hash: passwordHash,
        role: input.role,
        academy_wide: Boolean(input.academyWide),
        must_change_password: true,
        created_by: actor.id,
      },
      trx,
    );
    const created = await userModel.findById(id, trx);
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.USER_CREATED,
      recordType: 'user',
      recordId: id,
      campusId: campus.id,
      newValue: {
        userCode: created.user_code,
        name: created.name,
        email: created.email,
        role: created.role,
        campusId: created.campus_id,
        academyWide: Boolean(created.academy_wide),
      },
      ip,
    });
    return id;
  });

  const user = userModel.toUser(await userModel.findById(userId));
  // The temporary password is returned once so the administrator can hand it over.
  return { user, temporaryPassword };
}

export function listUsers(actor, filters) {
  const query = userModel.listQuery();
  scopeToAdminCampuses(query, actor, 'users.campus_id');
  if (filters.role) query.where('users.role', filters.role);
  if (filters.campusId) query.where('users.campus_id', filters.campusId);
  if (filters.status) query.where('users.status', filters.status);
  if (filters.q) {
    const like = `%${filters.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    query.where((qb) =>
      qb.whereILike('users.name', like).orWhereILike('users.email', like).orWhereILike('users.user_code', like),
    );
  }
  return paginate(query, filters, {
    orderBy: [{ column: 'users.name' }, { column: 'users.id' }],
    map: userModel.toUser,
  });
}

export async function getUser(actor, userId) {
  const row = await getAdministrableUser(actor, userId);
  const user = userModel.toUser(row);
  const grants = await campusAccessModel.listForUser(userId);
  return { ...user, campusAccess: grants.map(campusAccessModel.toCampusAccess) };
}

const ROLE_CHANGE_BLOCKERS = [
  ['activeEnrollments', 'The student still has active enrolments. Withdraw them first.'],
  ['activeClassesTaught', 'The teacher is still assigned to active classes. Reassign or archive them first.'],
  ['linkedChildren', 'The parent still has verified links to students. Remove them first.'],
  ['linkedGuardians', 'The student still has verified guardian links. Remove them first.'],
];

async function assertSafeToMoveOrRetype(userId, conn) {
  const dependencies = await userModel.activeDependencies(userId, conn);
  const blockers = ROLE_CHANGE_BLOCKERS.filter(([key]) => dependencies[key] > 0).map(([, message]) => message);
  if (blockers.length > 0) {
    throw new ConflictError('USER_HAS_DEPENDENCIES', blockers.join(' '), dependencies);
  }
}

export async function updateUser(actor, userId, changes, { ip }) {
  await db.transaction(async (trx) => {
    const before = await getAdministrableUser(actor, userId, trx, { forUpdate: true });
    const isSelf = before.id === actor.id;
    const nextRole = changes.role ?? before.role;

    if (isSelf && ['role', 'status', 'campusId', 'academyWide'].some((field) => field in changes)) {
      throw new ForbiddenError(
        'You cannot change your own role, campus, status or academy-wide access.',
        'CANNOT_MODIFY_SELF',
      );
    }
    assertCanManageRole(actor, before.role);
    assertCanManageRole(actor, nextRole);
    if ('academyWide' in changes) assertCanManageRole(actor, ROLES.ADMIN);
    if (changes.academyWide && nextRole !== ROLES.ADMIN) {
      throw new BadRequestError('INVALID_ACADEMY_WIDE', 'Only administrators can have academy-wide access.');
    }

    const updates = {};
    if (changes.name !== undefined && changes.name !== before.name) updates.name = changes.name;
    if (changes.email !== undefined && changes.email !== before.email) {
      if (await userModel.emailTaken(changes.email, { excludeId: before.id, conn: trx })) {
        throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists.');
      }
      updates.email = changes.email;
    }
    if (changes.role !== undefined && changes.role !== before.role) {
      await assertSafeToMoveOrRetype(before.id, trx);
      updates.role = changes.role;
      if (changes.role !== ROLES.ADMIN && before.academy_wide) updates.academy_wide = false;
    }
    if (changes.campusId !== undefined && changes.campusId !== before.campus_id) {
      assertCanAdministerCampus(actor, changes.campusId);
      await requireCampus(changes.campusId, trx);
      await assertSafeToMoveOrRetype(before.id, trx);
      updates.campus_id = changes.campusId;
    }
    if (changes.status !== undefined && changes.status !== before.status) updates.status = changes.status;
    if (changes.academyWide !== undefined && changes.academyWide !== Boolean(before.academy_wide)) {
      updates.academy_wide = changes.academyWide;
    }
    if (Object.keys(updates).length === 0) return;

    // Never leave the academy without an active four-campus administrator.
    const wasAcademyAdmin = before.role === ROLES.ADMIN && before.academy_wide && before.status === 'active';
    const staysAcademyAdmin =
      (updates.role ?? before.role) === ROLES.ADMIN &&
      Boolean(updates.academy_wide ?? before.academy_wide) &&
      (updates.status ?? before.status) === 'active';
    if (wasAcademyAdmin && !staysAcademyAdmin) {
      const others = await trx('users')
        .where({ role: ROLES.ADMIN, academy_wide: true, status: 'active' })
        .whereNot('id', before.id)
        .forUpdate()
        .count({ total: '*' })
        .first();
      if (Number(others.total) === 0) {
        throw new ConflictError('LAST_ACADEMY_ADMIN', 'The last academy-wide administrator cannot be removed.');
      }
    }

    await userModel.update(before.id, updates, trx);
    if (updates.status === 'inactive') {
      await sessionModel.revokeAllForUser(before.id, 'deactivated', { conn: trx });
    }
    await auditUserChanges(trx, { actor, before, updates, ip });
  });

  return getUser(actor, userId);
}

async function auditUserChanges(trx, { actor, before, updates, ip }) {
  const base = { actorId: actor.id, recordType: 'user', recordId: before.id, ip };
  const groups = [
    [AUDIT_EVENTS.USER_ROLE_CHANGED, { role: 'role', academy_wide: 'academyWide' }],
    [AUDIT_EVENTS.USER_CAMPUS_CHANGED, { campus_id: 'campusId' }],
    [AUDIT_EVENTS.USER_STATUS_CHANGED, { status: 'status' }],
    [AUDIT_EVENTS.USER_UPDATED, { name: 'name', email: 'email' }],
  ];
  for (const [eventType, fields] of groups) {
    const oldValue = {};
    const newValue = {};
    for (const [column, key] of Object.entries(fields)) {
      if (column in updates) {
        oldValue[key] = column === 'academy_wide' ? Boolean(before[column]) : before[column];
        newValue[key] = column === 'academy_wide' ? Boolean(updates[column]) : updates[column];
      }
    }
    if (Object.keys(newValue).length > 0) {
      await recordAudit(trx, {
        ...base,
        eventType,
        campusId: updates.campus_id ?? before.campus_id,
        oldValue,
        newValue,
      });
    }
  }
}

/** Sets a temporary password, forces a change at next login and ends existing sessions. */
export async function resetPassword(actor, userId, { temporaryPassword }, { ip }) {
  const password = temporaryPassword ?? generateTemporaryPassword();
  const passwordHash = await hashPassword(password);
  await db.transaction(async (trx) => {
    const target = await getAdministrableUser(actor, userId, trx, { forUpdate: true });
    assertCanManageRole(actor, target.role);
    await userModel.update(target.id, { password_hash: passwordHash, must_change_password: true }, trx);
    await sessionModel.revokeAllForUser(target.id, 'password_reset', { conn: trx });
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.USER_PASSWORD_RESET,
      recordType: 'user',
      recordId: target.id,
      campusId: target.campus_id,
      ip,
    });
  });
  return { temporaryPassword: password };
}

export async function listCampusAccess(actor, userId) {
  await getAdministrableUser(actor, userId);
  const rows = await campusAccessModel.listForUser(userId);
  return rows.map(campusAccessModel.toCampusAccess);
}

/** Explicitly authorises a user to work on another campus (Design Spec 2.4, CampusAccess). */
export async function grantCampusAccess(actor, userId, { campusId, accessRole }, { ip }) {
  const id = await db.transaction(async (trx) => {
    const target = await getAdministrableUser(actor, userId, trx, { forUpdate: true });
    await requireCampus(campusId, trx);
    if (target.role !== accessRole) {
      throw new BadRequestError(
        'ACCESS_ROLE_MISMATCH',
        `A ${target.role} account can only be granted "${target.role}" campus access.`,
      );
    }
    if (target.campus_id === campusId) {
      throw new ConflictError('PRIMARY_CAMPUS', 'This is already the user\'s primary campus.');
    }
    if (await campusAccessModel.hasActiveGrant({ userId: target.id, campusId, accessRole }, trx)) {
      throw new ConflictError('ACCESS_EXISTS', 'The user already has this campus access.');
    }
    const accessId = await campusAccessModel.insert(
      { user_id: target.id, campus_id: campusId, access_role: accessRole, granted_by: actor.id },
      trx,
    );
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.CAMPUS_ACCESS_GRANTED,
      recordType: 'campus_access',
      recordId: accessId,
      campusId,
      newValue: { userId: target.id, campusId, accessRole },
      ip,
    });
    return accessId;
  });
  return campusAccessModel.toCampusAccess(await campusAccessModel.findById(id));
}

export async function revokeCampusAccess(actor, userId, accessId, { ip }) {
  await db.transaction(async (trx) => {
    await getAdministrableUser(actor, userId, trx);
    const grant = await campusAccessModel.findById(accessId, trx);
    if (!grant || grant.user_id !== userId) throw new NotFoundError('Campus access');
    if (grant.status !== 'active') {
      throw new ConflictError('ACCESS_ALREADY_REVOKED', 'This campus access has already been revoked.');
    }
    await campusAccessModel.revoke(accessId, actor.id, trx);
    await recordAudit(trx, {
      actorId: actor.id,
      eventType: AUDIT_EVENTS.CAMPUS_ACCESS_REVOKED,
      recordType: 'campus_access',
      recordId: accessId,
      campusId: grant.campus_id,
      oldValue: { userId, campusId: grant.campus_id, accessRole: grant.access_role, status: 'active' },
      newValue: { status: 'revoked' },
      ip,
    });
  });
}
