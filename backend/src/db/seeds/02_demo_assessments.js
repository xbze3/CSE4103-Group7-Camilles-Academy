/**
 * Demo tests for the assessment engine, in Diamond's Form 4 Mathematics class: one open
 * test and one draft. Runs after 01_demo_data, which empties every table first.
 */
import { replaceForTest } from '../../modules/assessments/question.model.js';

const DAY_MS = 86_400_000;

const ALGEBRA_QUESTIONS = [
  {
    type: 'multiple_choice',
    prompt: 'Solve for x: 2x + 6 = 14',
    maxMarks: 2,
    options: [{ text: 'x = 3' }, { text: 'x = 4', correct: true }, { text: 'x = 7' }, { text: 'x = 10' }],
  },
  { type: 'true_false', prompt: 'The expression 3(x + 2) is equal to 3x + 6.', maxMarks: 1, correctAnswer: true },
  { type: 'short_answer', prompt: 'In one sentence, explain how you can check your answer to question 1.', maxMarks: 2 },
];

export async function seed(knex) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to load demo data into a production database.');
  }
  const cls = await knex('subject_classes').where({ code: 'DIA-F4-MATH' }).first('id', 'teacher_id');
  const now = Date.now();

  const [openTestId] = await knex('tests').insert({
    class_id: cls.id,
    title: 'Algebra quiz 1',
    instructions: 'Answer every question. You have 20 minutes once you start.',
    time_limit_minutes: 20,
    attempt_limit: 2,
    opens_at: new Date(now - DAY_MS),
    closes_at: new Date(now + 14 * DAY_MS),
    status: 'published',
    published_at: new Date(now - DAY_MS),
    published_by: cls.teacher_id,
    created_by: cls.teacher_id,
  });
  await replaceForTest(openTestId, ALGEBRA_QUESTIONS, knex);

  const [draftTestId] = await knex('tests').insert({
    class_id: cls.id,
    title: 'Linear equations test',
    time_limit_minutes: 40,
    attempt_limit: 1,
    created_by: cls.teacher_id,
  });
  await replaceForTest(draftTestId, ALGEBRA_QUESTIONS.slice(0, 1), knex);
}
