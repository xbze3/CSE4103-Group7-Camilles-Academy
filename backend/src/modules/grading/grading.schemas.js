import { z } from 'zod';

const id = z.coerce.number().int().positive();
const marks = z.number().min(0).max(1000);
const feedback = z.string().trim().max(5000).nullable();

export const markAttemptBody = z
  .strictObject({
    responses: z
      .array(z.strictObject({ questionId: id, marks, feedback: feedback.optional() }))
      .max(100)
      .default([]),
    feedback: feedback.optional(),
  })
  .refine((value) => value.responses.length > 0 || value.feedback !== undefined, {
    message: 'Give marks for at least one answer, or feedback.',
  });

/** Either a test's results, or one column of manual marks in a class. */
export const publishBody = z.union([
  z.strictObject({ assessmentId: id }),
  z.strictObject({ classId: id, title: z.string().trim().min(1).max(200) }),
]);

export const manualGradeBody = z.strictObject({
  studentId: id,
  title: z.string().trim().min(1, 'Say what the mark is for.').max(200),
  maxMarks: z.number().positive().max(1000).multipleOf(0.5, 'Use steps of 0.5.'),
  marks,
  feedback: feedback.optional(),
});

export const updateGradeBody = z
  .strictObject({ marks: marks.optional(), feedback: feedback.optional() })
  .refine((value) => value.marks !== undefined || value.feedback !== undefined, {
    message: 'Change the marks or the feedback.',
  });

export const classIdParam = z.object({ classId: id });
export const studentIdParam = z.object({ studentId: id });
