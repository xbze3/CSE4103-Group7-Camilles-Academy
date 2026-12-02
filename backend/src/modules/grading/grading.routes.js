/**
 * Marking, releasing results and the gradebook (Design Spec 3.2.7; SRS F12 to F14).
 */
import { Router } from 'express';
import { authorize } from '../../middleware/authorize.js';
import { requireClassAccess, requireStudentAccess } from '../../middleware/scope.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './grading.controller.js';
import {
  classIdParam,
  manualGradeBody,
  markAttemptBody,
  publishBody,
  studentIdParam,
  updateGradeBody,
} from './grading.schemas.js';

export const gradingRouter = Router();

gradingRouter.get('/grading/queue', authorize('grading:read'), controller.queue);
gradingRouter.put(
  '/attempts/:id/marks',
  authorize('grading:manage'),
  validate({ params: idParam, body: markAttemptBody }),
  controller.markAttempt,
);
gradingRouter.post('/grades/publish', authorize('grading:manage'), validate({ body: publishBody }), controller.publish);
gradingRouter.patch(
  '/grades/:id',
  authorize('grading:manage'),
  validate({ params: idParam, body: updateGradeBody }),
  controller.update,
);
gradingRouter.get(
  '/classes/:classId/gradebook',
  authorize('grading:read'),
  validate({ params: classIdParam }),
  requireClassAccess('teach'),
  controller.gradebook,
);
gradingRouter.post(
  '/classes/:classId/grades/manual',
  authorize('grading:manage'),
  validate({ params: classIdParam, body: manualGradeBody }),
  requireClassAccess('teach'),
  controller.createManual,
);
gradingRouter.get('/me/grades', authorize('me:grades'), controller.mine);
gradingRouter.get(
  '/students/:studentId/results',
  authorize('results:read'),
  validate({ params: studentIdParam }),
  requireStudentAccess(),
  controller.forStudent,
);
