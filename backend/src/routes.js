import { Router } from 'express';
import { db } from './db/knex.js';
import { authenticate } from './middleware/authenticate.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { assessmentRouter } from './modules/assessments/assessment.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { campusRouter } from './modules/campuses/campus.routes.js';
import { classRouter } from './modules/classes/class.routes.js';
import { meRouter } from './modules/classes/me.routes.js';
import { enrollmentRouter } from './modules/enrollments/enrollment.routes.js';
import { gradingRouter } from './modules/grading/grading.routes.js';
import { communicationRouter } from './modules/communication/communication.routes.js';
import { reportRouter } from './modules/reports/report.routes.js';
import { guardianLinkRouter } from './modules/guardians/guardianLink.routes.js';
import { resourceRouter } from './modules/resources/resource.routes.js';
import { assignmentRouter } from './modules/assignments/assignment.routes.js';
import { userRouter } from './modules/users/user.routes.js';

/**
 * Every route below the `authenticate()` line requires a valid session (deny by default);
 * only the auth routes and the health check are reachable without one.
 */
export function apiRouter() {
  const router = Router();

  router.get('/health', async (_req, res) => {
    try {
      await db.raw('SELECT 1');
      res.json({ data: { status: 'ok', database: 'ok' } });
    } catch {
      res.status(503).json({ data: { status: 'degraded', database: 'unreachable' } });
    }
  });
  router.use('/auth', authRouter);

  router.use(authenticate());
  router.use('/users', userRouter);
  router.use('/campuses', campusRouter);
  router.use('/admin', adminRouter);
  router.use('/parent-links', guardianLinkRouter);
  // Mounted before /me and /classes, which share prefixes with some grading paths.
  router.use(gradingRouter);
  router.use(reportRouter);
  router.use(communicationRouter);
  router.use('/me', meRouter);
  router.use('/enrollments', enrollmentRouter);
  // Teammates' placeholder routes are mounted before /classes because some share its prefix.
  router.use(assessmentRouter);
  router.use(resourceRouter);
  router.use(assignmentRouter);
  router.use('/classes', classRouter);

  return router;
}
