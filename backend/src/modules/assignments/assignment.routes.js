/**
 * Assignments and submissions (Design Spec component 6; SRS F11). Paths follow the frontend
 * contract in frontend/src/lib/contracts/assignments.ts.
 */
import { Router } from 'express';
import { singleFile } from '../../lib/uploads.js';
import { authorize } from '../../middleware/authorize.js';
import { requireClassAccess } from '../../middleware/scope.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './assignment.controller.js';
import { classIdParam, createAssignmentBody, gradeBody, updateAssignmentBody } from './assignment.schemas.js';

export const assignmentRouter = Router();

assignmentRouter.get(
  '/classes/:classId/assignments',
  authorize('assignments:read'),
  validate({ params: classIdParam }),
  requireClassAccess('view'),
  controller.list,
);
assignmentRouter.post(
  '/classes/:classId/assignments',
  authorize('assignments:manage'),
  validate({ params: classIdParam, body: createAssignmentBody }),
  requireClassAccess('teach'),
  controller.create,
);
assignmentRouter.patch(
  '/classes/:classId/assignments',
  authorize('assignments:manage'),
  validate({ params: classIdParam, body: updateAssignmentBody }),
  requireClassAccess('teach'),
  controller.update,
);
assignmentRouter.post(
  '/assignments/:id/submissions',
  authorize('assignments:submit'),
  singleFile('file'),
  validate({ params: idParam }),
  controller.submit,
);
assignmentRouter.get('/assignments/:id/submissions', authorize('assignments:read'), validate({ params: idParam }), controller.submissions);
assignmentRouter.get('/submissions/:id/download', authorize('assignments:read'), validate({ params: idParam }), controller.download);
assignmentRouter.put(
  '/submissions/:id/grade',
  authorize('assignments:manage'),
  validate({ params: idParam, body: gradeBody }),
  controller.grade,
);
assignmentRouter.post(
  '/assignments/:id/grades/release',
  authorize('assignments:manage'),
  validate({ params: idParam }),
  controller.release,
);
