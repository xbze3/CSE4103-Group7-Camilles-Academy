import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';

const code = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Class code is required.')
  .max(30)
  .regex(/^[A-Z0-9][A-Z0-9-]*$/, 'Use letters, digits and dashes only.');
const name = z.string().trim().min(1, 'Class name is required.').max(150);
const subject = z.string().trim().min(1, 'Subject is required.').max(100);
const academicPeriod = z.string().trim().min(1, 'Academic period is required.').max(30);
const id = z.coerce.number().int().positive();

export const createClassBody = z.strictObject({
  campusId: id,
  teacherId: id,
  code,
  name,
  subject,
  academicPeriod,
});

export const updateClassBody = z
  .strictObject({
    teacherId: id.optional(),
    code: code.optional(),
    name: name.optional(),
    subject: subject.optional(),
    academicPeriod: academicPeriod.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change.' });

export const listClassesQuery = z.object({
  ...paginationQuery,
  campusId: id.optional(),
  teacherId: id.optional(),
  academicPeriod: academicPeriod.optional(),
  status: z.enum(['active', 'archived']).optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const classStudentsQuery = z.object({
  status: z.enum(['active', 'withdrawn', 'all']).default('active'),
});

export const myClassesQuery = z.object({
  status: z.enum(['active', 'archived', 'all']).default('active'),
});
