import { Router } from 'express';
import { authorize } from '../../middleware/authorize.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './user.controller.js';
import {
  campusAccessParams,
  createUserBody,
  grantCampusAccessBody,
  listUsersQuery,
  resetPasswordBody,
  updateUserBody,
} from './user.schemas.js';

export const userRouter = Router();

userRouter.post('/', authorize('users:manage'), validate({ body: createUserBody }), controller.create);
userRouter.get('/', authorize('users:read'), validate({ query: listUsersQuery }), controller.list);
userRouter.get('/:id', authorize('users:read'), validate({ params: idParam }), controller.get);
userRouter.patch(
  '/:id',
  authorize('users:manage'),
  validate({ params: idParam, body: updateUserBody }),
  controller.update,
);
userRouter.post(
  '/:id/reset-password',
  authorize('users:manage'),
  validate({ params: idParam, body: resetPasswordBody }),
  controller.resetPassword,
);
userRouter.get(
  '/:id/campus-access',
  authorize('campusAccess:read'),
  validate({ params: idParam }),
  controller.listCampusAccess,
);
userRouter.post(
  '/:id/campus-access',
  authorize('campusAccess:manage'),
  validate({ params: idParam, body: grantCampusAccessBody }),
  controller.grantCampusAccess,
);
userRouter.delete(
  '/:id/campus-access/:accessId',
  authorize('campusAccess:manage'),
  validate({ params: campusAccessParams }),
  controller.revokeCampusAccess,
);
