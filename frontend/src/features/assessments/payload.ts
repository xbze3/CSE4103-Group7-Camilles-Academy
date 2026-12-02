import { fromIsoToLocalInput, toOffsetIso } from '@/lib/format';
import type { Assessment, Question } from '@/lib/api/types';

/** Editable state of the test builder. Dates are `datetime-local` strings, numbers are strings. */
export interface AssessmentForm {
  title: string;
  instructions: string;
  timeLimit: string;
  attemptLimit: string;
  shuffleQuestions: boolean;
  opensAt: string;
  closesAt: string;
  questions: Question[];
}

export interface AssessmentPayload {
  title: string;
  instructions: string | null;
  timeLimitMinutes: number | null;
  attemptLimit?: number;
  shuffleQuestions: boolean;
  opensAt: string | null;
  closesAt: string | null;
  questions: Question[];
}

export function emptyForm(): AssessmentForm {
  return { title: '', instructions: '', timeLimit: '', attemptLimit: '', shuffleQuestions: false, opensAt: '', closesAt: '', questions: [] };
}

export function formFromAssessment(assessment: Assessment): AssessmentForm {
  return {
    title: assessment.title,
    instructions: assessment.instructions ?? '',
    timeLimit: assessment.timeLimitMinutes ? String(assessment.timeLimitMinutes) : '',
    attemptLimit: String(assessment.attemptLimit),
    shuffleQuestions: assessment.shuffleQuestions ?? false,
    opensAt: fromIsoToLocalInput(assessment.opensAt),
    closesAt: fromIsoToLocalInput(assessment.closesAt),
    questions: assessment.questions ?? [],
  };
}

/** The API's schemas are strict: send exactly the fields each question type allows. */
function cleanQuestion(question: Question): Question {
  const base: Question = { type: question.type, prompt: question.prompt.trim() };
  if (question.maxMarks !== undefined) base.maxMarks = question.maxMarks;
  if (question.type === 'multiple_choice') {
    base.options = (question.options ?? []).map((option) => ({ text: option.text.trim(), correct: Boolean(option.correct) }));
  }
  if (question.type === 'true_false' && question.correctAnswer !== undefined) base.correctAnswer = question.correctAnswer;
  return base;
}

export function buildAssessmentPayload(form: AssessmentForm): AssessmentPayload {
  const payload: AssessmentPayload = {
    title: form.title.trim(),
    instructions: form.instructions.trim() || null,
    timeLimitMinutes: form.timeLimit.trim() ? Number(form.timeLimit) : null,
    shuffleQuestions: form.shuffleQuestions,
    opensAt: form.opensAt ? toOffsetIso(form.opensAt) : null,
    closesAt: form.closesAt ? toOffsetIso(form.closesAt) : null,
    questions: form.questions.map(cleanQuestion),
  };
  if (form.attemptLimit.trim()) payload.attemptLimit = Number(form.attemptLimit);
  return payload;
}
