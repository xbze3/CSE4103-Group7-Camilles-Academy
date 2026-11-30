/**
 * Assessment engine and grading routes - owned by Morando Edwards (Design Spec components
 * 5 and 7). Test creation, editing, publishing, closing and the student list are live.
 * The remaining routes still answer 501 NOT_IMPLEMENTED so the frontend can integrate
 * against stable URLs; they are replaced phase by phase.
 */
import { Router } from 'express';
import { NotImplementedError } from '../../lib/errors.js';
import { authorize } from '../../middleware/authorize.js';
import { requireClassAccess } from '../../middleware/scope.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './assessment.controller.js';
import {
  classAssessmentsQuery,
  classIdParam,
  createAssessmentBody,
  myAssessmentsQuery,
  publishAssessmentBody,
  updateAssessmentBody,
} from './assessment.schemas.js';

const OWNER = 'Morando Edwards';

export const assessmentRouter = Router();

// Component 5 - Assessment Engine
assessmentRouter.post(
  '/assessments',
  authorize('assessments:manage'),
  validate({ body: createAssessmentBody }),
  controller.create,
);
assessmentRouter.get('/assessments/:id', authorize('assessments:read'), validate({ params: idParam }), controller.get);
assessmentRouter.patch(
  '/assessments/:id',
  authorize('assessments:manage'),
  validate({ params: idParam, body: updateAssessmentBody }),
  controller.update,
);
assessmentRouter.post(
  '/assessments/:id/publish',
  authorize('assessments:manage'),
  validate({ params: idParam, body: publishAssessmentBody }),
  controller.publish,
);
assessmentRouter.post(
  '/assessments/:id/close',
  authorize('assessments:manage'),
  validate({ params: idParam }),
  controller.close,
);
assessmentRouter.get(
  '/classes/:classId/assessments',
  authorize('assessments:read'),
  validate({ params: classIdParam, query: classAssessmentsQuery }),
  requireClassAccess('teach'),
  controller.listForClass,
);
assessmentRouter.get(
  '/me/assessments',
  authorize('me:assessments'),
  validate({ query: myAssessmentsQuery }),
  controller.listMine,
);
assessmentRouter.post('/assessments/:id/exceptions', placeholder('Assessment exceptions'));
assessmentRouter.post('/assessments/:id/attempts', placeholder('Starting attempts'));
assessmentRouter.patch('/attempts/:id/responses', placeholder('Saving answers'));
assessmentRouter.post('/attempts/:id/submit', placeholder('Submitting attempts'));
assessmentRouter.get('/assessments/:id/results', placeholder('Assessment results'));

// Component 7 - Grading, Gradebook & Reports
assessmentRouter.get('/grading/queue', placeholder('Grading queue'));
assessmentRouter.put('/grades/:id', placeholder('Entering grades'));
assessmentRouter.patch('/grades/:id', placeholder('Changing grades'));
assessmentRouter.post('/grades/publish', placeholder('Publishing grades'));
assessmentRouter.get('/classes/:classId/gradebook', placeholder('Class gradebook'));
assessmentRouter.post('/classes/:classId/grades/manual', placeholder('Manual grade entry'));
assessmentRouter.get('/me/grades', placeholder('Student grades'));
assessmentRouter.post('/reports/preview', placeholder('Report preview'));
assessmentRouter.post('/reports/pdf', placeholder('Report PDF'));

function placeholder(area) {
  return function notImplemented() {
    throw new NotImplementedError(OWNER, area);
  };
}
