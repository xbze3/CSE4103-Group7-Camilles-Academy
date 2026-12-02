/**
 * Resources (Design Spec component 4) are live. Assignment routes (component 6) are still
 * placeholders that answer 501 NOT_IMPLEMENTED.
 */
import { Router } from 'express';
import { NotImplementedError } from '../../lib/errors.js';
import { singleFile } from '../../lib/uploads.js';
import { authorize } from '../../middleware/authorize.js';
import { requireClassAccess } from '../../middleware/scope.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './resource.controller.js';
import {
  categoryBody,
  classCategoryParams,
  classIdParam,
  createResourceBody,
  listQuery,
  updateResourceBody,
} from './resource.schemas.js';

const OWNER = 'Clarence Lucius';

function placeholder(area) {
  return function notImplemented() {
    throw new NotImplementedError(OWNER, area);
  };
}

export const resourceRouter = Router();

// Component 4 - Resource Management (REQ-37 to REQ-49)
resourceRouter.get(
  '/classes/:classId/resources',
  authorize('resources:read'),
  validate({ params: classIdParam, query: listQuery }),
  requireClassAccess('view'),
  controller.list,
);
resourceRouter.post(
  '/classes/:classId/resources',
  authorize('resources:manage'),
  singleFile('file'),
  validate({ params: classIdParam, body: createResourceBody }),
  requireClassAccess('teach'),
  controller.create,
);
resourceRouter.patch(
  '/resources/:id',
  authorize('resources:manage'),
  validate({ params: idParam, body: updateResourceBody }),
  controller.update,
);
resourceRouter.delete('/resources/:id', authorize('resources:manage'), validate({ params: idParam }), controller.remove);
resourceRouter.put(
  '/resources/:id/file',
  authorize('resources:manage'),
  singleFile('file'),
  validate({ params: idParam }),
  controller.replaceFile,
);
resourceRouter.get('/resources/:id/download', authorize('resources:read'), validate({ params: idParam }), controller.download);
resourceRouter.get(
  '/classes/:classId/categories',
  authorize('resources:read'),
  validate({ params: classIdParam }),
  requireClassAccess('view'),
  controller.listCategories,
);
resourceRouter.post(
  '/classes/:classId/categories',
  authorize('resources:manage'),
  validate({ params: classIdParam, body: categoryBody }),
  requireClassAccess('teach'),
  controller.createCategory,
);
resourceRouter.patch(
  '/classes/:classId/categories/:id',
  authorize('resources:manage'),
  validate({ params: classCategoryParams, body: categoryBody }),
  requireClassAccess('teach'),
  controller.renameCategory,
);
resourceRouter.delete(
  '/classes/:classId/categories/:id',
  authorize('resources:manage'),
  validate({ params: classCategoryParams }),
  requireClassAccess('teach'),
  controller.deleteCategory,
);

// Component 6 - Assignment Management
resourceRouter.get('/classes/:classId/assignments', placeholder('Listing assignments'));
resourceRouter.post('/classes/:classId/assignments', placeholder('Creating assignments'));
resourceRouter.patch('/classes/:classId/assignments', placeholder('Editing assignments'));
resourceRouter.post('/assignments/:id/submissions', placeholder('Submitting assignments'));
resourceRouter.get('/assignments/:id/submissions', placeholder('Submission statuses'));
resourceRouter.get('/submissions/:id/download', placeholder('Downloading submissions'));
