import { describe, expect, it } from 'vitest';
import { buildAssessmentPayload, emptyForm, formFromAssessment, type AssessmentForm } from './payload';
import type { Assessment } from '@/lib/api/types';

describe('assessment payload', () => {
  it('sends only the fields the API accepts for each question type', () => {
    const form: AssessmentForm = {
      ...emptyForm(),
      title: ' Algebra quiz ',
      questions: [
        {
          id: 21,
          position: 1,
          type: 'multiple_choice',
          prompt: 'Solve 2x + 6 = 14',
          maxMarks: 2,
          correctAnswer: true,
          options: [
            { id: 1, text: 'x = 3', correct: false },
            { id: 2, text: 'x = 4', correct: true },
          ],
        },
        { id: 22, type: 'true_false', prompt: '3(x+2) = 3x+6', maxMarks: 1, correctAnswer: true, options: [{ text: 'stale', correct: false }] },
        { type: 'short_answer', prompt: 'Explain', maxMarks: 2, correctAnswer: false, options: [] },
      ],
    };
    const payload = buildAssessmentPayload(form);
    expect(payload.title).toBe('Algebra quiz');
    expect(payload.questions).toEqual([
      {
        type: 'multiple_choice',
        prompt: 'Solve 2x + 6 = 14',
        maxMarks: 2,
        options: [
          { text: 'x = 3', correct: false },
          { text: 'x = 4', correct: true },
        ],
      },
      { type: 'true_false', prompt: '3(x+2) = 3x+6', maxMarks: 1, correctAnswer: true },
      { type: 'short_answer', prompt: 'Explain', maxMarks: 2 },
    ]);
  });

  it('leaves marks and the answer out of a draft question that has none yet', () => {
    const payload = buildAssessmentPayload({
      ...emptyForm(),
      title: 'Draft',
      questions: [{ type: 'true_false', prompt: 'Unfinished' }],
    });
    expect(payload.questions).toEqual([{ type: 'true_false', prompt: 'Unfinished' }]);
  });

  it('turns blank numbers into null and local dates into offset ISO strings', () => {
    const payload = buildAssessmentPayload({ ...emptyForm(), title: 'Timed', timeLimit: '', opensAt: '2026-12-01T09:00', closesAt: '' });
    expect(payload.timeLimitMinutes).toBeNull();
    expect(payload.closesAt).toBeNull();
    expect(payload.opensAt).toMatch(/(Z|[+-]\d{2}:\d{2})$/);
    expect(buildAssessmentPayload({ ...emptyForm(), title: 'T', timeLimit: '20' }).timeLimitMinutes).toBe(20);
  });

  it('round-trips a saved assessment into form state', () => {
    const saved = {
      id: 7,
      title: 'Algebra quiz 1',
      instructions: null,
      class: { id: 3, code: 'DIA-F4-MATH', name: 'Form 4 Mathematics', campusId: 2 },
      timeLimitMinutes: 20,
      attemptLimit: 2,
      opensAt: '2026-12-01T13:00:00.000Z',
      closesAt: null,
      availability: 'upcoming',
      questionCount: 0,
      totalMarks: 0,
      status: 'published',
      questions: [],
    } as Assessment;
    const form = formFromAssessment(saved);
    expect(form.instructions).toBe('');
    expect(form.timeLimit).toBe('20');
    expect(form.attemptLimit).toBe('2');
    expect(form.closesAt).toBe('');
    expect(form.opensAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
