import { Router } from 'express';
import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './admin.controller.js';

const settingsBody = z
  .record(z.string(), z.number())
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one setting.' });

const period = {
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
};
const fromBeforeTo = [
  (value) => !value.from || !value.to || value.from <= value.to,
  { message: '"from" must be before "to".', path: ['from'] },
];

const activityQuery = z
  .object({ ...period, campusId: z.coerce.number().int().positive().optional() })
  .refine(...fromBeforeTo);

const auditQuery = z
  .object({
    ...paginationQuery,
    ...period,
    actorId: z.coerce.number().int().positive().optional(),
    eventType: z.string().trim().min(1).max(64).optional(),
    recordType: z.string().trim().min(1).max(40).optional(),
    recordId: z.string().trim().min(1).max(64).optional(),
    campusId: z.coerce.number().int().positive().optional(),
  })
  .refine(...fromBeforeTo);

export const adminRouter = Router();

adminRouter.get('/overview', authorize('admin:overview'), controller.overview);
adminRouter.get('/activity', authorize('admin:activity'), validate({ query: activityQuery }), controller.activity);
adminRouter.get('/settings', authorize('settings:read'), controller.getSettings);
adminRouter.put('/settings', authorize('settings:manage'), validate({ body: settingsBody }), controller.updateSettings);
adminRouter.get('/audit-logs', authorize('audit:read'), validate({ query: auditQuery }), controller.searchAuditLogs);
