import { describe, expect, it } from 'vitest';
import { demoAssignments, resetDemoAssignments } from './assignments';
import type { AssignmentInput } from '@/lib/contracts/assignments';

const day = 86_400_000;
const input = (overrides: Partial<AssignmentInput> = {}): AssignmentInput => ({
  title: 'Algebra problem set',
  instructions: 'Show your working.',
  dueAt: new Date(Date.now() + 3 * day).toISOString(),
  maxMarks: 20,
  allowLate: false,
  allowResubmission: false,
  status: 'published',
  ...overrides,
});
const pdf = (name = 'work.pdf') => new File(['%PDF-1.4 homework'], name, { type: 'application/pdf' });
const kezia = { id: 12, name: 'Kezia Franklin' };
const marcus = { id: 13, name: 'Marcus Hall' };

async function setup(overrides: Partial<AssignmentInput> = {}) {
  resetDemoAssignments();
  return demoAssignments.create(3, 'Form 4 Mathematics', input(overrides));
}

describe('demo assignments', () => {
  it('hides drafts from students but not from the teacher', async () => {
    await setup({ status: 'draft', title: 'Hidden draft' });
    const forStudent = await demoAssignments.list(3, 'Form 4 Mathematics', { includeDrafts: false });
    const forTeacher = await demoAssignments.list(3, 'Form 4 Mathematics', { includeDrafts: true });
    expect(forStudent.map((a) => a.title)).not.toContain('Hidden draft');
    expect(forTeacher.map((a) => a.title)).toContain('Hidden draft');
  });

  it('accepts on-time work and keeps only the student own submission visible to them', async () => {
    const assignment = await setup();
    await demoAssignments.submit(assignment.id, pdf(), kezia);
    await demoAssignments.submit(assignment.id, pdf('marcus.pdf'), marcus);
    const own = await demoAssignments.listSubmissions(assignment.id, { role: 'student', id: kezia.id });
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ studentId: kezia.id, late: false, version: 1 });
    const all = await demoAssignments.listSubmissions(assignment.id, { role: 'teacher', id: 11 });
    expect(all).toHaveLength(2);
  });

  it('refuses late work unless late work is allowed, and flags it when it is', async () => {
    const closed = await setup({ dueAt: new Date(Date.now() - day).toISOString(), allowLate: false });
    await expect(demoAssignments.submit(closed.id, pdf(), kezia)).rejects.toMatchObject({ code: 'LATE_NOT_ALLOWED' });

    const open = await demoAssignments.create(3, 'Form 4 Mathematics', input({ dueAt: new Date(Date.now() - day).toISOString(), allowLate: true }));
    const submission = await demoAssignments.submit(open.id, pdf(), kezia);
    expect(submission.late).toBe(true);
  });

  it('allows a resubmission only when the assignment permits it and the work is not marked', async () => {
    const strict = await setup({ allowResubmission: false });
    await demoAssignments.submit(strict.id, pdf(), kezia);
    await expect(demoAssignments.submit(strict.id, pdf(), kezia)).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });

    const flexible = await demoAssignments.create(3, 'Form 4 Mathematics', input({ allowResubmission: true }));
    const first = await demoAssignments.submit(flexible.id, pdf(), kezia);
    const second = await demoAssignments.submit(flexible.id, pdf('v2.pdf'), kezia);
    expect(second.version).toBe(first.version + 1);
    await demoAssignments.grade(second.id, { marks: 15, feedback: 'Good' });
    await expect(demoAssignments.submit(flexible.id, pdf('v3.pdf'), kezia)).rejects.toMatchObject({ code: 'ALREADY_MARKED' });
  });

  it('rejects an unsupported file before accepting a submission', async () => {
    const assignment = await setup();
    await expect(demoAssignments.submit(assignment.id, new File(['x'], 'run.exe'), kezia)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('rejects marks outside 0 to the maximum, in steps of 0.5', async () => {
    const assignment = await setup({ maxMarks: 10 });
    const submission = await demoAssignments.submit(assignment.id, pdf(), kezia);
    await expect(demoAssignments.grade(submission.id, { marks: 11, feedback: '' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(demoAssignments.grade(submission.id, { marks: -1, feedback: '' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(demoAssignments.grade(submission.id, { marks: 7.3, feedback: '' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('keeps marks and feedback hidden from the student until the teacher releases them', async () => {
    const assignment = await setup({ maxMarks: 10 });
    const submission = await demoAssignments.submit(assignment.id, pdf(), kezia);
    await demoAssignments.grade(submission.id, { marks: 8.5, feedback: 'Well done' });

    const draftView = await demoAssignments.listSubmissions(assignment.id, { role: 'student', id: kezia.id });
    expect(draftView[0]).toMatchObject({ marks: null, feedback: null, released: false });
    expect(await demoAssignments.myGrades(kezia.id)).toEqual([]);
    const teacherView = await demoAssignments.listSubmissions(assignment.id, { role: 'teacher', id: 11 });
    expect(teacherView[0]).toMatchObject({ marks: 8.5, released: false });

    const result = await demoAssignments.release(assignment.id);
    expect(result.released).toBe(1);
    const released = await demoAssignments.listSubmissions(assignment.id, { role: 'student', id: kezia.id });
    expect(released[0]).toMatchObject({ marks: 8.5, feedback: 'Well done', released: true });
    const grades = await demoAssignments.myGrades(kezia.id);
    expect(grades).toHaveLength(1);
    expect(grades[0]).toMatchObject({ assignmentTitle: 'Algebra problem set', maxMarks: 10, marks: 8.5 });
  });

  it('does not release work that has no marks yet, and never shows one student another student marks', async () => {
    const assignment = await setup();
    const kez = await demoAssignments.submit(assignment.id, pdf(), kezia);
    await demoAssignments.submit(assignment.id, pdf('m.pdf'), marcus);
    await demoAssignments.grade(kez.id, { marks: 12, feedback: '' });
    expect((await demoAssignments.release(assignment.id)).released).toBe(1);
    expect(await demoAssignments.myGrades(marcus.id)).toEqual([]);
  });
});
