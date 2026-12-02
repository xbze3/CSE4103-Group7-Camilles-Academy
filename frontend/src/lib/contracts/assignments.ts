// Contract for the assignment endpoints (Design Specifications 3.2.6), for whoever builds the backend module.
//
//   GET   /api/classes/:classId/assignments        -> { data: Assignment[] }  teacher: all, student: published only
//   POST  /api/classes/:classId/assignments        -> 201 { data: Assignment }  JSON AssignmentInput
//   PATCH /api/classes/:classId/assignments        -> { data: Assignment }      JSON { id, ...fields } (path reserved by the placeholder router)
//   POST  /api/assignments/:id/submissions         -> 201 { data: Submission }  multipart field "file"; enrolled student only,
//                                                    late only if allowLate, again only if allowResubmission and not yet marked
//   GET   /api/assignments/:id/submissions         -> { data: Submission[] }    teacher: every student's latest, student: own only
//   GET   /api/submissions/:id/download            -> the file; the student who submitted it and the class teacher
//   PUT   /api/submissions/:id/grade               -> { data: Submission }      JSON { marks, feedback }; saved as a draft
//   POST  /api/assignments/:id/grades/release      -> { data: { released: number } }   makes marks visible to the student and linked parents
//   GET   /api/me/grades                           -> { data: StudentGrade[] }  student's own released marks
//   GET   /api/students/:studentId/results         -> { data: StudentGrade[] }  verified guardian of that student (released marks only)
//
// Statuses are never stored: they are calculated from the deadline and the submission when shown.

export interface Assignment {
  id: number;
  classId: number;
  title: string;
  instructions: string;
  dueAt: string;
  maxMarks: number;
  allowLate: boolean;
  allowResubmission: boolean;
  status: 'draft' | 'published';
  createdAt: string;
}

export interface AssignmentInput {
  title: string;
  instructions: string;
  dueAt: string;
  maxMarks: number;
  allowLate: boolean;
  allowResubmission: boolean;
  status: 'draft' | 'published';
}

export interface Submission {
  id: number;
  assignmentId: number;
  studentId: number;
  studentName: string;
  fileName: string;
  fileSize: number;
  submittedAt: string;
  late: boolean;
  /** Earlier versions are kept by the backend; this is the latest. */
  version: number;
  marks: number | null;
  feedback: string | null;
  /** Marks and feedback are hidden from the student and parents until released. */
  released: boolean;
}

export interface StudentGrade {
  assignmentId: number;
  assignmentTitle: string;
  classId: number;
  className: string;
  maxMarks: number;
  marks: number;
  feedback: string | null;
  releasedAt: string;
}

export type SubmissionStatus = 'pending' | 'submitted' | 'late' | 'missing';

/** Calculated when viewed, so it is always current. */
export function submissionStatus(assignment: Pick<Assignment, 'dueAt'>, submission: Pick<Submission, 'submittedAt'> | null, now: Date): SubmissionStatus {
  const due = new Date(assignment.dueAt).getTime();
  if (submission) return new Date(submission.submittedAt).getTime() > due ? 'late' : 'submitted';
  return now.getTime() > due ? 'missing' : 'pending';
}

/** Marks run from 0 to the maximum in steps of 0.5. Returns a message, or null when valid. */
export function checkMarks(value: string, maxMarks: number): string | null {
  if (value.trim() === '') return 'Enter the marks.';
  const marks = Number(value);
  if (Number.isNaN(marks)) return 'Enter the marks as a number.';
  if (marks < 0 || marks > maxMarks) return `Marks must be between 0 and ${maxMarks}.`;
  if ((marks * 2) % 1 !== 0) return 'Use steps of 0.5.';
  return null;
}

export type SubmitCheck = { ok: true; late: boolean } | { ok: false; reason: string };

/**
 * May this student submit now? The server decides for real; this only explains the rules before an upload is attempted.
 * Marks are hidden until release, so a student sees "marked" only for released work.
 */
export function canSubmit(
  assignment: Pick<Assignment, 'dueAt' | 'allowLate' | 'allowResubmission' | 'status'>,
  submission: Pick<Submission, 'marks'> | null,
  now: Date,
): SubmitCheck {
  if (assignment.status !== 'published') return { ok: false, reason: 'This assignment is not open for submissions.' };
  const late = now.getTime() > new Date(assignment.dueAt).getTime();
  if (submission && submission.marks !== null) return { ok: false, reason: 'Your work has been marked, so it cannot be replaced.' };
  if (submission && !assignment.allowResubmission) return { ok: false, reason: 'You have already submitted this assignment, and resubmitting is not allowed.' };
  if (late && !assignment.allowLate) return { ok: false, reason: 'The deadline has passed and this assignment does not accept late work.' };
  return { ok: true, late };
}
