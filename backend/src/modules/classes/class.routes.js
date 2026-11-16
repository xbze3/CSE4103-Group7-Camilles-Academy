import { Router } from 'express';
import { authorize } from '../../middleware/authorize.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './class.controller.js';
import { classStudentsQuery, createClassBody, listClassesQuery, updateClassBody } from './class.schemas.js';

export const classRouter = Router();

classRouter.post('/', authorize('classes:manage'), validate({ body: createClassBody }), controller.create);
classRouter.get('/', authorize('classes:list'), validate({ query: listClassesQuery }), controller.list);
classRouter.get('/:id', authorize('classes:view'), validate({ params: idParam }), controller.get);
classRouter.patch(
  '/:id',
  authorize('classes:manage'),
  validate({ params: idParam, body: updateClassBody }),
  controller.update,
);
classRouter.post('/:id/archive', authorize('classes:manage'), validate({ params: idParam }), controller.archive);
classRouter.get(
  '/:id/students',
  authorize('classes:roster'),
  validate({ params: idParam, query: classStudentsQuery }),
  controller.students,
);
