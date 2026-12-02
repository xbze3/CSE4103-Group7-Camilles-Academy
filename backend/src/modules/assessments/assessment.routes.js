/**
 * Assessment engine and grading routes - owned by Morando Edwards (Design Spec components
 * 5 and 7). Tests, attempts, exceptions and participation results are live; marking and
 * the gradebook are in modules/grading. Reports still answer 501 NOT_IMPLEMENTED.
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
  exceptionBody,
  myAssessmentsQuery,
  publishAssessmentBody,
  saveResponsesBody,
  submitAttemptBody,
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
assessmentRouter.post(
  '/assessments/:id/exceptions',
  authorize('assessments:manage'),
  validate({ params: idParam, body: exceptionBody }),
  controller.grantException,
);
assessmentRouter.get(
  '/assessments/:id/results',
  authorize('assessments:read'),
  validate({ params: idParam }),
  controller.results,
);

// Attempts (REQ-58 to REQ-67)
assessmentRouter.post(
  '/assessments/:id/attempts',
  authorize('attempts:take'),
  validate({ params: idParam }),
  controller.startAttempt,
);
assessmentRouter.get('/attempts/:id', authorize('attempts:read'), validate({ params: idParam }), controller.getAttempt);
assessmentRouter.patch(
  '/attempts/:id/responses',
  authorize('attempts:take'),
  validate({ params: idParam, body: saveResponsesBody }),
  controller.saveResponses,
);
assessmentRouter.post(
  '/attempts/:id/submit',
  authorize('attempts:take'),
  validate({ params: idParam, body: submitAttemptBody }),
  controller.submitAttempt,
);

// Component 7 - Reports (grading lives in modules/grading)
assessmentRouter.post('/reports/preview', placeholder('Report preview'));
assessmentRouter.post('/reports/pdf', placeholder('Report PDF'));

function placeholder(area) {
  return function notImplemented() {
    throw new NotImplementedError(OWNER, area);
  };
}
