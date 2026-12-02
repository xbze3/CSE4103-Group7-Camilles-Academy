import { z } from 'zod';

export const MAX_QUESTIONS = 100;
export const MAX_OPTIONS = 10;
export const MAX_TIME_LIMIT_MINUTES = 300;

const id = z.coerce.number().int().positive();
const title = z.string().trim().min(1, 'Title is required.').max(200);
const instructions = z.string().trim().max(5000).nullable();
const timeLimitMinutes = z.number().int().min(1).max(MAX_TIME_LIMIT_MINUTES).nullable();
const attemptLimit = z.number().int().min(1).max(10);
// An explicit offset is required so a teacher's local time is never misread.
const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const marks = z.number().positive().max(1000).multipleOf(0.5, 'Use steps of 0.5.');
const prompt = z.string().trim().min(1, 'Question text is required.').max(5000);
const option = z.strictObject({
  text: z.string().trim().min(1, 'Option text is required.').max(1000),
  correct: z.boolean().default(false),
});

// Drafts may be incomplete (no marks or answer yet); publishing checks completeness.
const question = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('multiple_choice'),
    prompt,
    maxMarks: marks.optional(),
    options: z.array(option).max(MAX_OPTIONS).default([]),
  }),
  z.strictObject({
    type: z.literal('true_false'),
    prompt,
    maxMarks: marks.optional(),
    correctAnswer: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal('short_answer'), prompt, maxMarks: marks.optional() }),
]);
const questions = z.array(question).max(MAX_QUESTIONS);

export const createAssessmentBody = z.strictObject({
  classId: id,
  title,
  instructions: instructions.optional(),
  timeLimitMinutes: timeLimitMinutes.optional(),
  attemptLimit: attemptLimit.optional(),
  shuffleQuestions: z.boolean().optional(),
  opensAt: dateTime.nullable().optional(),
  closesAt: dateTime.nullable().optional(),
  questions: questions.default([]),
});

export const updateAssessmentBody = z
  .strictObject({
    title: title.optional(),
    instructions: instructions.optional(),
    timeLimitMinutes: timeLimitMinutes.optional(),
    attemptLimit: attemptLimit.optional(),
    shuffleQuestions: z.boolean().optional(),
    opensAt: dateTime.nullable().optional(),
    closesAt: dateTime.nullable().optional(),
    questions: questions.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change.' });

/** Dates given here replace the saved ones. Without an opening date the test opens now. */
export const publishAssessmentBody = z.strictObject({
  opensAt: dateTime.optional(),
  closesAt: dateTime.optional(),
});

export const classIdParam = z.object({ classId: id });

export const classAssessmentsQuery = z.object({
  status: z.enum(['draft', 'published', 'closed']).optional(),
});

export const myAssessmentsQuery = z.object({
  availability: z.enum(['upcoming', 'open', 'closed', 'all']).default('all'),
});

// Attempts (REQ-58 to REQ-67)

/** Answers are checked against each question's type by the service. */
const response = z.strictObject({
  questionId: id,
  answer: z.union([z.number().int(), z.boolean(), z.string(), z.null()]),
});

export const saveResponsesBody = z.strictObject({
  responses: z.array(response).min(1).max(MAX_QUESTIONS),
});

/** The page asks the student to confirm; the API requires the confirmation too (REQ-63). */
export const submitAttemptBody = z.strictObject({
  confirm: z.literal(true, { error: 'Confirm the submission.' }),
});

export const exceptionBody = z
  .strictObject({
    studentId: id,
    opensAt: dateTime.nullable().optional(),
    closesAt: dateTime.nullable().optional(),
    extraAttempts: z.number().int().min(0).max(10).optional(),
    reason: z.string().trim().min(1, 'Give a reason.').max(500),
  })
  .refine((value) => value.opensAt || value.closesAt || value.extraAttempts, {
    message: 'Change the dates or give extra attempts.',
  });
