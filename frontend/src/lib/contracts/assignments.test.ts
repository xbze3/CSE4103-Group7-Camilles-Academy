import { describe, expect, it } from 'vitest';
import { checkMarks, submissionStatus, type Assignment, type Submission } from './assignments';

const assignment = (overrides: Partial<Assignment> = {}): Assignment => ({
  id: 1,
  classId: 3,
  title: 'Essay',
  instructions: '',
  dueAt: '2026-12-10T12:00:00.000Z',
  maxMarks: 20,
  allowLate: true,
  allowResubmission: false,
  status: 'published',
  createdAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

const submission = (submittedAt: string, overrides: Partial<Submission> = {}): Submission => ({
  id: 5,
  assignmentId: 1,
  studentId: 12,
  studentName: 'Kezia Franklin',
  fileName: 'essay.pdf',
  fileSize: 1000,
  submittedAt,
  late: false,
  version: 1,
  marks: null,
  feedback: null,
  released: false,
  ...overrides,
});

describe('submissionStatus', () => {
  const before = new Date('2026-12-05T00:00:00.000Z');
  const after = new Date('2026-12-11T00:00:00.000Z');

  it('is pending before the deadline when nothing was submitted', () => {
    expect(submissionStatus(assignment(), null, before)).toBe('pending');
  });

  it('is missing once the deadline passes with nothing submitted', () => {
    expect(submissionStatus(assignment(), null, after)).toBe('missing');
  });

  it('is submitted when the work arrived before the deadline', () => {
    expect(submissionStatus(assignment(), submission('2026-12-09T10:00:00.000Z'), after)).toBe('submitted');
  });

  it('is late when the work arrived after the deadline', () => {
    expect(submissionStatus(assignment(), submission('2026-12-10T12:00:01.000Z'), after)).toBe('late');
  });

  it('calculates from the current time, so the same assignment turns missing as time passes', () => {
    const a = assignment();
    expect(submissionStatus(a, null, new Date('2026-12-10T11:59:59.000Z'))).toBe('pending');
    expect(submissionStatus(a, null, new Date('2026-12-10T12:00:01.000Z'))).toBe('missing');
  });
});

describe('checkMarks', () => {
  it('accepts a mark from 0 up to the maximum in steps of 0.5', () => {
    expect(checkMarks('0', 20)).toBeNull();
    expect(checkMarks('17.5', 20)).toBeNull();
    expect(checkMarks('20', 20)).toBeNull();
  });

  it('rejects empty, negative, too high and odd-step marks with a clear message', () => {
    expect(checkMarks('', 20)).toMatch(/Enter/);
    expect(checkMarks('-1', 20)).toMatch(/between 0 and 20/);
    expect(checkMarks('21', 20)).toMatch(/between 0 and 20/);
    expect(checkMarks('abc', 20)).toMatch(/Enter/);
    expect(checkMarks('7.3', 20)).toMatch(/0\.5/);
  });
});
