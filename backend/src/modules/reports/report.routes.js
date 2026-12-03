/**
 * Academic performance reports (SRS F15): preview as JSON, or download as a PDF.
 */
import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { writeReportPdf } from './report.pdf.js';
import { buildReport } from './report.service.js';

const id = z.coerce.number().int().positive();
const reportBody = z.strictObject({
  studentId: id.optional(),
  classId: id.optional(),
  campusId: id.optional(),
  academicPeriod: z.string().trim().min(1).max(40).optional(),
});

export const reportRouter = Router();

reportRouter.post('/reports/preview', authorize('reports:generate'), validate({ body: reportBody }), async (req, res) => {
  res.json({ data: await buildReport(req.user, req.valid.body) });
});

reportRouter.post('/reports/pdf', authorize('reports:generate'), validate({ body: reportBody }), async (req, res) => {
  const report = await buildReport(req.user, req.valid.body);
  const name = report.students.length === 1 ? report.students[0].student.userCode : 'class';
  res.setHeader('Content-Type', 'application/pdf');
  res.attachment(`report-${name}.pdf`);
  writeReportPdf(report, res);
});
