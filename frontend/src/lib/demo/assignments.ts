import { ApiError } from '@/lib/api/client';
import {
  checkMarks,
  type Assignment,
  type AssignmentInput,
  type StudentGrade,
  type Submission,
} from '@/lib/contracts/assignments';
import { validateUpload } from '@/lib/files';

// In-memory stand-in for the assignment endpoints. It follows src/lib/contracts/assignments.ts and resets on refresh.

const DAY = 86_400_000;
let nextId = 5000;
const assignments = new Map<number, Assignment>();
const classNames = new Map<number, string>();
const seeded = new Set<number>();
let submissions: Submission[] = [];
const files = new Map<number, File>();
const releasedAt = new Map<number, string>();

const nowIso = () => new Date().toISOString();
const pause = () => new Promise((resolve) => setTimeout(resolve, 120));
const notFound = () => new ApiError(404, 'NOT_FOUND', 'That could not be found.');
const invalid = (message: string) => new ApiError(400, 'VALIDATION_ERROR', message);
const conflict = (code: string, message: string) => new ApiError(409, code, message);

export function resetDemoAssignments() {
  assignments.clear();
  classNames.clear();
  seeded.clear();
  submissions = [];
  files.clear();
  releasedAt.clear();
}

function seed(classId: number, className: string) {
  classNames.set(classId, className);
  if (seeded.has(classId)) return;
  seeded.add(classId);
  const make = (input: Omit<Assignment, 'id' | 'classId' | 'createdAt'>) => {
    const assignment: Assignment = { ...input, id: nextId++, classId, createdAt: nowIso() };
    assignments.set(assignment.id, assignment);
  };
  make({
    title: 'Algebra problem set',
    instructions: 'Complete questions 1 to 10 from the worksheet. Show your working and upload a PDF or a photo of your pages.',
    dueAt: new Date(Date.now() + 4 * DAY).toISOString(),
    maxMarks: 20,
    allowLate: true,
    allowResubmission: true,
    status: 'published',
  });
  make({
    title: 'Geometry worksheet',
    instructions: 'Answer all questions on the worksheet handed out in class.',
    dueAt: new Date(Date.now() - DAY).toISOString(),
    maxMarks: 10,
    allowLate: false,
    allowResubmission: false,
    status: 'published',
  });
}

function requireAssignment(id: number): Assignment {
  const assignment = assignments.get(id);
  if (!assignment) throw notFound();
  return assignment;
}

function requireSubmission(id: number): Submission {
  const submission = submissions.find((item) => item.id === id);
  if (!submission) throw notFound();
  return submission;
}

function validateInput(input: Partial<AssignmentInput>) {
  if (input.title !== undefined && !input.title.trim()) throw invalid('Enter a title.');
  if (input.maxMarks !== undefined && !(input.maxMarks > 0 && input.maxMarks <= 1000)) throw invalid('Maximum marks must be more than 0 and at most 1000.');
  if (input.dueAt !== undefined && Number.isNaN(new Date(input.dueAt).getTime())) throw invalid('Enter a valid deadline.');
}

export const demoAssignments = {
  async list(classId: number, className: string, options: { includeDrafts: boolean }): Promise<Assignment[]> {
    await pause();
    seed(classId, className);
    return [...assignments.values()]
      .filter((item) => item.classId === classId && (options.includeDrafts || item.status === 'published'))
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
      .map((item) => ({ ...item }));
  },

  async create(classId: number, className: string, input: AssignmentInput): Promise<Assignment> {
    await pause();
    validateInput(input);
    if (!input.title.trim()) throw invalid('Enter a title.');
    classNames.set(classId, className);
    const assignment: Assignment = { ...input, title: input.title.trim(), id: nextId++, classId, createdAt: nowIso() };
    assignments.set(assignment.id, assignment);
    return { ...assignment };
  },

  async update(id: number, patch: Partial<AssignmentInput>): Promise<Assignment> {
    await pause();
    validateInput(patch);
    const assignment = requireAssignment(id);
    Object.assign(assignment, patch);
    return { ...assignment };
  },

  async submit(assignmentId: number, file: File, actor: { id: number; name: string }): Promise<Submission> {
    await pause();
    const assignment = requireAssignment(assignmentId);
    if (assignment.status !== 'published') throw notFound();
    const problem = validateUpload(file);
    if (problem) throw invalid(problem);

    const late = Date.now() > new Date(assignment.dueAt).getTime();
    if (late && !assignment.allowLate) throw conflict('LATE_NOT_ALLOWED', 'The deadline has passed and this assignment does not accept late work.');

    const existing = submissions.find((item) => item.assignmentId === assignmentId && item.studentId === actor.id);
    if (existing) {
      if (existing.marks !== null) throw conflict('ALREADY_MARKED', 'This work has already been marked, so it cannot be replaced.');
      if (!assignment.allowResubmission) throw conflict('ALREADY_SUBMITTED', 'You have already submitted this assignment, and resubmitting is not allowed.');
      Object.assign(existing, { fileName: file.name, fileSize: file.size, submittedAt: nowIso(), late, version: existing.version + 1 });
      files.set(existing.id, file);
      return { ...existing };
    }

    const submission: Submission = {
      id: nextId++,
      assignmentId,
      studentId: actor.id,
      studentName: actor.name,
      fileName: file.name,
      fileSize: file.size,
      submittedAt: nowIso(),
      late,
      version: 1,
      marks: null,
      feedback: null,
      released: false,
    };
    submissions.push(submission);
    files.set(submission.id, file);
    return { ...submission };
  },

  /** Teachers see every submission with its draft marks; students see only their own, with marks once released. */
  async listSubmissions(assignmentId: number, viewer: { role: 'teacher' | 'student'; id: number }): Promise<Submission[]> {
    await pause();
    requireAssignment(assignmentId);
    const all = submissions.filter((item) => item.assignmentId === assignmentId);
    if (viewer.role === 'teacher') return all.map((item) => ({ ...item }));
    return all
      .filter((item) => item.studentId === viewer.id)
      .map((item) => (item.released ? { ...item } : { ...item, marks: null, feedback: null }));
  },

  file(submissionId: number): File | null {
    return files.get(submissionId) ?? null;
  },

  async grade(submissionId: number, input: { marks: number; feedback: string }): Promise<Submission> {
    await pause();
    const submission = requireSubmission(submissionId);
    const assignment = requireAssignment(submission.assignmentId);
    const problem = checkMarks(String(input.marks), assignment.maxMarks);
    if (problem) throw invalid(problem);
    submission.marks = input.marks;
    submission.feedback = input.feedback.trim() || null;
    return { ...submission };
  },

  async release(assignmentId: number): Promise<{ released: number }> {
    await pause();
    requireAssignment(assignmentId);
    let released = 0;
    for (const submission of submissions) {
      if (submission.assignmentId === assignmentId && submission.marks !== null && !submission.released) {
        submission.released = true;
        releasedAt.set(submission.id, nowIso());
        released += 1;
      }
    }
    return { released };
  },

  async myGrades(studentId: number): Promise<StudentGrade[]> {
    await pause();
    return submissions
      .filter((item) => item.studentId === studentId && item.released && item.marks !== null)
      .map((item) => {
        const assignment = requireAssignment(item.assignmentId);
        return {
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          classId: assignment.classId,
          className: classNames.get(assignment.classId) ?? `Class ${assignment.classId}`,
          maxMarks: assignment.maxMarks,
          marks: item.marks as number,
          feedback: item.feedback,
          releasedAt: releasedAt.get(item.id) ?? nowIso(),
        };
      });
  },
};
