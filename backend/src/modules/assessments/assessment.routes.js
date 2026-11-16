/**
 * PLACEHOLDER - owned by Morando Edwards (assessments, questions, attempts, time limits,
 * submissions, grading, feedback and results; Design Spec components 5 and 7).
 *
 * These routes only reserve the endpoint paths from the Design Specifications so the frontend
 * can integrate against stable URLs. Every handler answers 501 NOT_IMPLEMENTED. Replace them
 * with real controllers; backend/README.md ("Adding a module") lists the building blocks.
 */
import { Router } from 'express';
import { NotImplementedError } from '../../lib/errors.js';

const OWNER = 'Morando Edwards';

function placeholder(area) {
  return function notImplemented() {
    throw new NotImplementedError(OWNER, area);
  };
}

export const assessmentRouter = Router();

// Component 5 - Assessment Engine
assessmentRouter.post('/assessments', placeholder('Creating assessments'));
assessmentRouter.patch('/assessments/:id', placeholder('Editing assessments'));
assessmentRouter.post('/assessments/:id/publish', placeholder('Publishing assessments'));
assessmentRouter.post('/assessments/:id/close', placeholder('Closing assessments'));
assessmentRouter.post('/assessments/:id/exceptions', placeholder('Assessment exceptions'));
assessmentRouter.get('/me/assessments', placeholder('Student assessment list'));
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
