/**
 * PLACEHOLDER - owned by Clarence Lucius (resources and assignments; Design Spec
 * components 4 and 6).
 *
 * These routes only reserve the endpoint paths from the Design Specifications so the frontend
 * can integrate against stable URLs. Every handler answers 501 NOT_IMPLEMENTED. Replace them
 * with real controllers; backend/README.md ("Adding a module") lists the building blocks.
 */
import { Router } from 'express';
import { NotImplementedError } from '../../lib/errors.js';

const OWNER = 'Clarence Lucius';

function placeholder(area) {
  return function notImplemented() {
    throw new NotImplementedError(OWNER, area);
  };
}

export const resourceRouter = Router();

// Component 4 - Resource Management
resourceRouter.get('/classes/:classId/resources', placeholder('Listing resources'));
resourceRouter.post('/classes/:classId/resources', placeholder('Uploading resources'));
resourceRouter.patch('/resources/:id', placeholder('Editing resources'));
resourceRouter.delete('/resources/:id', placeholder('Removing resources'));
resourceRouter.put('/resources/:id/file', placeholder('Replacing resource files'));
resourceRouter.get('/resources/:id/download', placeholder('Downloading resources'));
resourceRouter.get('/classes/:classId/categories', placeholder('Resource categories'));
resourceRouter.post('/classes/:classId/categories', placeholder('Creating resource categories'));
resourceRouter.patch('/classes/:classId/categories/:id', placeholder('Renaming resource categories'));
resourceRouter.delete('/classes/:classId/categories/:id', placeholder('Deleting resource categories'));

// Component 6 - Assignment Management
resourceRouter.get('/classes/:classId/assignments', placeholder('Listing assignments'));
resourceRouter.post('/classes/:classId/assignments', placeholder('Creating assignments'));
resourceRouter.patch('/classes/:classId/assignments', placeholder('Editing assignments'));
resourceRouter.post('/assignments/:id/submissions', placeholder('Submitting assignments'));
resourceRouter.get('/assignments/:id/submissions', placeholder('Submission statuses'));
resourceRouter.get('/submissions/:id/download', placeholder('Downloading submissions'));
