/**
 * Per-role permission matrix (REQ-14 to REQ-19, SRS 5.3 "RBAC on every API endpoint").
 *
 * Every endpoint is called by every role. A denied role must get 403 FORBIDDEN before any
 * validation or lookup happens; an allowed role must get past the role check (any status
 * other than 401/403). Requests use ids from the caller's own campus so scope checks pass.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { db, resetDatabase } from '../support/db.js';
import { signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

const ROLES = ['academyAdmin', 'campusAdmin', 'teacher', 'student', 'parent'];
const ADMINS = ['academyAdmin', 'campusAdmin'];

let world;
const agents = {};

before(async () => {
  await resetDatabase();
  world = await buildWorld();
  const accounts = {
    academyAdmin: world.users.academyAdmin,
    campusAdmin: world.users.diamondAdmin,
    teacher: world.users.diamondTeacher,
    student: world.users.diamondStudent,
    parent: world.users.diamondParent,
  };
  for (const role of ROLES) agents[role] = await signIn(accounts[role]);
});

after(teardown);

/** [label, allowed roles, request builder]. Bodies are deliberately empty or invalid. */
function matrix() {
  const { users, classes, enrollments, links, campus } = world;
  return [
    ['POST /api/users', ADMINS, (a) => a.post('/api/users').send({})],
    ['GET /api/users', ADMINS, (a) => a.get('/api/users')],
    ['GET /api/users/:id', ADMINS, (a) => a.get(`/api/users/${users.diamondStudent2.id}`)],
    ['PATCH /api/users/:id', ADMINS, (a) => a.patch(`/api/users/${users.diamondStudent2.id}`).send({})],
    ['POST /api/users/:id/reset-password', ADMINS, (a) => a.post(`/api/users/${users.diamondStudent2.id}/reset-password`).send({ temporaryPassword: 1 })],
    ['GET /api/users/:id/campus-access', ADMINS, (a) => a.get(`/api/users/${users.diamondTeacher2.id}/campus-access`)],
    ['POST /api/users/:id/campus-access', ['academyAdmin'], (a) => a.post(`/api/users/${users.diamondTeacher2.id}/campus-access`).send({})],
    ['DELETE /api/users/:id/campus-access/:accessId', ['academyAdmin'], (a) => a.delete(`/api/users/${users.diamondTeacher2.id}/campus-access/999999`)],
    ['GET /api/campuses', ADMINS, (a) => a.get('/api/campuses')],
    ['GET /api/campuses/:id/overview', ADMINS, (a) => a.get(`/api/campuses/${campus.DIA}/overview`)],
    ['GET /api/admin/overview', ['academyAdmin'], (a) => a.get('/api/admin/overview')],
    ['GET /api/admin/activity', ADMINS, (a) => a.get('/api/admin/activity')],
    ['GET /api/admin/settings', ADMINS, (a) => a.get('/api/admin/settings')],
    ['PUT /api/admin/settings', ['academyAdmin'], (a) => a.put('/api/admin/settings').send({})],
    ['GET /api/admin/audit-logs', ADMINS, (a) => a.get('/api/admin/audit-logs')],
    ['POST /api/parent-links', ADMINS, (a) => a.post('/api/parent-links').send({})],
    ['GET /api/parent-links', [...ADMINS, 'parent'], (a) => a.get('/api/parent-links')],
    ['PATCH /api/parent-links/:id', ADMINS, (a) => a.patch(`/api/parent-links/${links.diamondParentLink}`).send({})],
    ['POST /api/classes', ADMINS, (a) => a.post('/api/classes').send({})],
    ['GET /api/classes', ADMINS, (a) => a.get('/api/classes')],
    ['GET /api/classes/:id', [...ADMINS, 'teacher', 'student'], (a) => a.get(`/api/classes/${classes.diamondMath.id}`)],
    ['PATCH /api/classes/:id', ADMINS, (a) => a.patch(`/api/classes/${classes.diamondMath.id}`).send({})],
    ['POST /api/classes/:id/archive', ADMINS, (a) => a.post('/api/classes/999999/archive')],
    ['GET /api/classes/:id/students', [...ADMINS, 'teacher'], (a) => a.get(`/api/classes/${classes.diamondMath.id}/students`)],
    ['POST /api/enrollments', ADMINS, (a) => a.post('/api/enrollments').send({})],
    ['GET /api/enrollments', ADMINS, (a) => a.get('/api/enrollments')],
    ['GET /api/enrollments/:id', ADMINS, (a) => a.get(`/api/enrollments/${enrollments.diamondStudentInDiamondMath}`)],
    ['PATCH /api/enrollments/:id', ADMINS, (a) => a.patch(`/api/enrollments/${enrollments.diamondStudentInDiamondMath}`).send({})],
    ['GET /api/me/classes', ['teacher', 'student'], (a) => a.get('/api/me/classes')],
    ['POST /api/assessments', ['teacher'], (a) => a.post('/api/assessments').send({})],
    ['GET /api/assessments/:id', [...ADMINS, 'teacher'], (a) => a.get('/api/assessments/999999')],
    ['PATCH /api/assessments/:id', ['teacher'], (a) => a.patch('/api/assessments/999999').send({})],
    ['POST /api/assessments/:id/publish', ['teacher'], (a) => a.post('/api/assessments/999999/publish').send({})],
    ['POST /api/assessments/:id/close', ['teacher'], (a) => a.post('/api/assessments/999999/close')],
    ['GET /api/classes/:classId/assessments', [...ADMINS, 'teacher'], (a) => a.get(`/api/classes/${classes.diamondMath.id}/assessments`)],
    ['GET /api/me/assessments', ['student'], (a) => a.get('/api/me/assessments')],
    ['POST /api/assessments/:id/exceptions', ['teacher'], (a) => a.post('/api/assessments/999999/exceptions').send({})],
    ['GET /api/assessments/:id/results', [...ADMINS, 'teacher'], (a) => a.get('/api/assessments/999999/results')],
    ['POST /api/assessments/:id/attempts', ['student'], (a) => a.post('/api/assessments/999999/attempts')],
    ['GET /api/attempts/:id', [...ADMINS, 'teacher', 'student'], (a) => a.get('/api/attempts/999999')],
    ['PATCH /api/attempts/:id/responses', ['student'], (a) => a.patch('/api/attempts/999999/responses').send({})],
    ['POST /api/attempts/:id/submit', ['student'], (a) => a.post('/api/attempts/999999/submit').send({})],
    ['GET /api/classes/:classId/resources', [...ADMINS, 'teacher', 'student'], (a) => a.get(`/api/classes/${classes.diamondMath.id}/resources`)],
    ['POST /api/classes/:classId/resources', ['teacher'], (a) => a.post(`/api/classes/${classes.diamondMath.id}/resources`).send({})],
    ['PATCH /api/resources/:id', ['teacher'], (a) => a.patch('/api/resources/999999').send({})],
    ['DELETE /api/resources/:id', ['teacher'], (a) => a.delete('/api/resources/999999')],
    ['PUT /api/resources/:id/file', ['teacher'], (a) => a.put('/api/resources/999999/file')],
    ['GET /api/resources/:id/download', [...ADMINS, 'teacher', 'student'], (a) => a.get('/api/resources/999999/download')],
    ['GET /api/classes/:classId/categories', [...ADMINS, 'teacher', 'student'], (a) => a.get(`/api/classes/${classes.diamondMath.id}/categories`)],
    ['POST /api/classes/:classId/categories', ['teacher'], (a) => a.post(`/api/classes/${classes.diamondMath.id}/categories`).send({})],
    ['GET /api/classes/:classId/assignments', [...ADMINS, 'teacher', 'student'], (a) => a.get(`/api/classes/${classes.diamondMath.id}/assignments`)],
    ['POST /api/classes/:classId/assignments', ['teacher'], (a) => a.post(`/api/classes/${classes.diamondMath.id}/assignments`).send({})],
    ['PATCH /api/classes/:classId/assignments', ['teacher'], (a) => a.patch(`/api/classes/${classes.diamondMath.id}/assignments`).send({})],
    ['POST /api/assignments/:id/submissions', ['student'], (a) => a.post('/api/assignments/999999/submissions')],
    ['GET /api/assignments/:id/submissions', [...ADMINS, 'teacher', 'student'], (a) => a.get('/api/assignments/999999/submissions')],
    ['GET /api/submissions/:id/download', [...ADMINS, 'teacher', 'student'], (a) => a.get('/api/submissions/999999/download')],
    ['PUT /api/submissions/:id/grade', ['teacher'], (a) => a.put('/api/submissions/999999/grade').send({})],
    ['POST /api/assignments/:id/grades/release', ['teacher'], (a) => a.post('/api/assignments/999999/grades/release')],
    ['POST /api/reports/preview', ROLES, (a) => a.post('/api/reports/preview').send({})],
    ['POST /api/reports/pdf', ROLES, (a) => a.post('/api/reports/pdf').send({})],
    ['GET /api/announcements', ROLES, (a) => a.get('/api/announcements')],
    ['GET /api/announcements/managed', [...ADMINS, 'teacher'], (a) => a.get('/api/announcements/managed')],
    ['POST /api/announcements', [...ADMINS, 'teacher'], (a) => a.post('/api/announcements').send({})],
    ['PATCH /api/announcements/:id', [...ADMINS, 'teacher'], (a) => a.patch('/api/announcements/999999').send({})],
    ['DELETE /api/announcements/:id', [...ADMINS, 'teacher'], (a) => a.delete('/api/announcements/999999')],
    ['POST /api/announcements/:id/read', ROLES, (a) => a.post('/api/announcements/999999/read')],
    ['GET /api/me/notifications', ROLES, (a) => a.get('/api/me/notifications')],
    ['POST /api/me/notifications/read', ROLES, (a) => a.post('/api/me/notifications/read').send({})],
    ['GET /api/grading/queue', [...ADMINS, 'teacher'], (a) => a.get('/api/grading/queue')],
    ['PUT /api/attempts/:id/marks', ['teacher'], (a) => a.put('/api/attempts/999999/marks').send({})],
    ['POST /api/grades/publish', ['teacher'], (a) => a.post('/api/grades/publish').send({})],
    ['PATCH /api/grades/:id', ['teacher'], (a) => a.patch('/api/grades/999999').send({})],
    ['GET /api/classes/:classId/gradebook', [...ADMINS, 'teacher'], (a) => a.get(`/api/classes/${classes.diamondMath.id}/gradebook`)],
    ['POST /api/classes/:classId/grades/manual', ['teacher'], (a) => a.post(`/api/classes/${classes.diamondMath.id}/grades/manual`).send({})],
    ['GET /api/me/grades', ['student'], (a) => a.get('/api/me/grades')],
    ['GET /api/students/:studentId/results', [...ADMINS, 'teacher', 'parent'], (a) => a.get(`/api/students/${users.diamondStudent.id}/results`)],
    ['GET /api/auth/me', ROLES, (a) => a.get('/api/auth/me')],
  ];
}

describe('role permission matrix', () => {
  test('every role is allowed or denied exactly as the policy says', async () => {
    const failures = [];
    let checks = 0;
    for (const [label, allowed, call] of matrix()) {
      for (const role of ROLES) {
        const res = await call(agents[role]);
        checks += 1;
        const shouldAllow = allowed.includes(role);
        const denied = res.status === 403 && res.body.error?.code === 'FORBIDDEN';
        if (shouldAllow && (res.status === 401 || res.status === 403)) {
          failures.push(`${role} should be allowed ${label}, got ${res.status} ${res.body.error?.code}`);
        }
        if (!shouldAllow && !denied) {
          failures.push(`${role} should be denied ${label}, got ${res.status} ${res.body.error?.code}`);
        }
      }
    }
    assert.deepEqual(failures, []);
    assert.equal(checks, matrix().length * ROLES.length);
  });

  test('role denials are recorded in the audit log', async () => {
    const before = await db('audit_logs').where({ event_type: 'ACCESS_DENIED', actor_id: world.users.diamondStudent.id }).count({ n: '*' }).first();
    await agents.student.get('/api/admin/audit-logs');
    const entry = await db('audit_logs')
      .where({ event_type: 'ACCESS_DENIED', actor_id: world.users.diamondStudent.id })
      .orderBy('id', 'desc')
      .first();
    assert.equal(entry.new_value.path, '/api/admin/audit-logs');
    assert.equal(entry.new_value.code, 'FORBIDDEN');
    const after = await db('audit_logs').where({ event_type: 'ACCESS_DENIED', actor_id: world.users.diamondStudent.id }).count({ n: '*' }).first();
    assert.equal(Number(after.n), Number(before.n) + 1);
  });
});
