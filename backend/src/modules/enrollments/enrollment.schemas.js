import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';

const id = z.coerce.number().int().positive();

/** Bulk enrolment is capped so one request stays well inside the 3-second response target. */
export const MAX_BULK_ENROLLMENT = 500;

export const createEnrollmentsBody = z.strictObject({
  classId: id,
  studentIds: z
    .array(z.number().int().positive())
    .min(1, 'Select at least one student.')
    .max(MAX_BULK_ENROLLMENT, `At most ${MAX_BULK_ENROLLMENT} students per request.`),
});

export const updateEnrollmentBody = z.strictObject({
  status: z.enum(['active', 'withdrawn']),
});

export const listEnrollmentsQuery = z.object({
  ...paginationQuery,
  classId: id.optional(),
  studentId: id.optional(),
  campusId: id.optional(),
  academicPeriod: z.string().trim().min(1).max(30).optional(),
  status: z.enum(['active', 'withdrawn']).optional(),
});
