import { Router } from 'express';
import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';
import { authorize } from '../../middleware/authorize.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './guardianLink.controller.js';

const id = z.coerce.number().int().positive();

const createLinkBody = z.strictObject({ guardianId: id, studentId: id });
const updateLinkBody = z.strictObject({ status: z.enum(['verified', 'removed']) });
const listLinksQuery = z.object({
  ...paginationQuery,
  guardianId: id.optional(),
  studentId: id.optional(),
  campusId: id.optional(),
  status: z.enum(['verified', 'removed']).optional(),
});

export const guardianLinkRouter = Router();

guardianLinkRouter.post('/', authorize('parentLinks:manage'), validate({ body: createLinkBody }), controller.create);
guardianLinkRouter.get('/', authorize('parentLinks:read'), validate({ query: listLinksQuery }), controller.list);
guardianLinkRouter.patch(
  '/:id',
  authorize('parentLinks:manage'),
  validate({ params: idParam, body: updateLinkBody }),
  controller.update,
);
