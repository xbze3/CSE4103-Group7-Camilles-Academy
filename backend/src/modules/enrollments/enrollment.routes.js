import { Router } from 'express';
import { authorize } from '../../middleware/authorize.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './enrollment.controller.js';
import { createEnrollmentsBody, listEnrollmentsQuery, updateEnrollmentBody } from './enrollment.schemas.js';

export const enrollmentRouter = Router();

enrollmentRouter.post(
  '/',
  authorize('enrollments:manage'),
  validate({ body: createEnrollmentsBody }),
  controller.create,
);
enrollmentRouter.get('/', authorize('enrollments:read'), validate({ query: listEnrollmentsQuery }), controller.list);
enrollmentRouter.get('/:id', authorize('enrollments:read'), validate({ params: idParam }), controller.get);
enrollmentRouter.patch(
  '/:id',
  authorize('enrollments:manage'),
  validate({ params: idParam, body: updateEnrollmentBody }),
  controller.update,
);
