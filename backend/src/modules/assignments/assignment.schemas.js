import { z } from 'zod';

const id = z.coerce.number().int().positive();
const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const fields = {
  title: z.string().trim().min(1, 'Enter a title.').max(200),
  instructions: z.string().trim().min(1, 'Enter the instructions.').max(10000),
  dueAt: dateTime,
  maxMarks: z.number().positive().max(1000).multipleOf(0.5, 'Use steps of 0.5.'),
  allowLate: z.boolean(),
  allowResubmission: z.boolean(),
  status: z.enum(['draft', 'published']),
};

export const createAssignmentBody = z.strictObject(fields);

/** The id travels in the body because the reserved route is PATCH /classes/:classId/assignments. */
export const updateAssignmentBody = z
  .strictObject({ id, ...Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()])) })
  .refine((value) => Object.keys(value).length > 1, { message: 'Provide at least one field to change.' });

export const gradeBody = z.strictObject({
  marks: z.number().min(0).max(1000),
  feedback: z.string().trim().max(5000).nullable().optional(),
});

export const classIdParam = z.object({ classId: id });
