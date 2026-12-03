/**
 * Announcements and notifications (SRS F17).
 */
import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../middleware/authorize.js';
import { idParam, validate } from '../../middleware/validate.js';
import * as announcements from './announcement.service.js';
import * as notifications from './notification.service.js';

const id = z.coerce.number().int().positive();
const roles = z.array(z.enum(['admin', 'teacher', 'student', 'parent'])).min(1).max(4);
const createBody = z.strictObject({
  title: z.string().trim().min(1, 'Enter a title.').max(200),
  body: z.string().trim().min(1, 'Write the message.').max(5000),
  audience: z.enum(['class', 'campus', 'academy']),
  classId: id.optional(),
  campusId: id.optional(),
  roles: roles.optional(),
});
const updateBody = z
  .strictObject({
    title: z.string().trim().min(1).max(200).optional(),
    body: z.string().trim().min(1).max(5000).optional(),
    status: z.enum(['published', 'archived']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Change the title, the message or the status.' });
const readBody = z.strictObject({ ids: z.array(id).max(100).optional() });

export const communicationRouter = Router();

communicationRouter.get('/announcements', authorize('announcements:read'), async (req, res) => {
  res.json({ data: await announcements.listForUser(req.user) });
});
communicationRouter.get('/announcements/managed', authorize('announcements:manage'), async (req, res) => {
  res.json({ data: await announcements.listManaged(req.user) });
});
communicationRouter.post('/announcements', authorize('announcements:manage'), validate({ body: createBody }), async (req, res) => {
  res.status(201).json({ data: await announcements.createAnnouncement(req.user, req.valid.body) });
});
communicationRouter.patch(
  '/announcements/:id',
  authorize('announcements:manage'),
  validate({ params: idParam, body: updateBody }),
  async (req, res) => {
    res.json({ data: await announcements.updateAnnouncement(req.user, req.valid.params.id, req.valid.body) });
  },
);
communicationRouter.delete('/announcements/:id', authorize('announcements:manage'), validate({ params: idParam }), async (req, res) => {
  await announcements.removeAnnouncement(req.user, req.valid.params.id);
  res.status(204).end();
});
communicationRouter.post('/announcements/:id/read', authorize('announcements:read'), validate({ params: idParam }), async (req, res) => {
  await announcements.markRead(req.user, req.valid.params.id);
  res.status(204).end();
});
communicationRouter.get('/me/notifications', authorize('announcements:read'), async (req, res) => {
  res.json({ data: await notifications.listForUser(req.user) });
});
communicationRouter.post('/me/notifications/read', authorize('announcements:read'), validate({ body: readBody }), async (req, res) => {
  await notifications.markRead(req.user, req.valid.body.ids);
  res.status(204).end();
});
