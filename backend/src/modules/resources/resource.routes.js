/**
 * Resources and their categories (Design Spec component 4; SRS F7, F8).
 */
import { Router } from 'express';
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
