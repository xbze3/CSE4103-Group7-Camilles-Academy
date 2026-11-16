import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../middleware/authorize.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as controller from './campus.controller.js';

const overviewQuery = z.object({ academicPeriod: z.string().trim().min(1).max(30).optional() });

export const campusRouter = Router();

campusRouter.get('/', authorize('campuses:read'), controller.list);
campusRouter.get(
  '/:id/overview',
  authorize('campuses:read'),
  validate({ params: idParam, query: overviewQuery }),
  controller.overview,
);
