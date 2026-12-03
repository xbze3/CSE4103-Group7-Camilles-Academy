// Types mirror docs/api-reference.md. Field names are camelCase and timestamps are ISO 8601 strings.

export type Role = 'admin' | 'teacher' | 'student' | 'parent';

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface CampusAccess {
  id?: number;
  campusId: number;
  accessRole: 'admin' | 'teacher' | 'student';
  status?: 'active' | 'revoked';
  campus?: CampusRef;
}

export interface User {
  id: number;
  userCode: string;
  name: string;
  email: string;
  role: Role;
  campusId: number;
  academyWide: boolean;
  status: 'active' | 'inactive';
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  campusAccess?: CampusAccess[];
}

export interface Session {
  user: User;
  dashboard: '/admin' | '/teacher' | '/student' | '/parent';
  mustChangePassword: boolean;
}

export interface CampusRef {
  id: number;
  code: string;
  name: string;
}

export interface UserRef {
  id: number;
  userCode: string;
  name: string;
}

export interface ClassSummary {
  id: number;
  code: string;
  name: string;
  subject: string;
  academicPeriod: string;
  status: 'active' | 'archived';
  campus: CampusRef;
  teacher: UserRef;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  activeEnrollments?: number;
}

export interface RosterEntry {
  id: number;
  studentId: number;
  classId: number;
  status: 'active' | 'withdrawn';
  enrolledAt: string;
  student: { id: number; userCode: string; name: string; email: string; status: 'active' | 'inactive' };
}

export interface Enrollment {
  id: number;
  studentId: number;
  classId: number;
  status: 'active' | 'withdrawn';
  enrolledAt: string;
  withdrawnAt: string | null;
  student?: { id: number; userCode: string; name: string };
  class?: { id: number; code: string; name: string };
}

export interface CampusCounts {
  students: number;
  teachers: number;
  parents: number;
  admins: number;
  activeClasses: number;
  archivedClasses: number;
  activeEnrollments: number;
}

export interface Campus extends CampusRef {
  counts: CampusCounts;
}

export interface AdminOverview {
  campuses: Campus[];
  totals: CampusCounts;
}

export interface ActivitySummary {
  from: string;
  to: string;
  campusId: number | null;
  signIns: { succeeded: number; failed: number; distinctUsers: number };
  accessDenied: number;
  activeSessions: number;
  activeUsers: number;
  events: { eventType: string; count: number }[];
}

export interface Setting {
  key: 'sessionTimeoutMinutes' | 'uploadMaxSizeMb' | 'defaultAttemptLimit';
  value: number;
  default: number;
  min: number;
  max: number;
  description: string;
}

export interface AuditEntry {
  id: number;
  eventType: string;
  actor: UserRef | null;
  recordType: string | null;
  recordId: string | null;
  campusId: number | null;
  oldValue: unknown;
  newValue: unknown;
  ip: string | null;
  createdAt: string;
}

export interface GuardianLink {
  id: number;
  status: 'verified' | 'removed';
  guardian: UserRef;
  student: UserRef & { campusId: number };
  verifiedBy: number | null;
  verifiedAt: string | null;
  removedBy: number | null;
  removedAt: string | null;
}

// ---- Online tests (assessments) ----

export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export interface QuestionOption {
  id?: number;
  text: string;
  correct: boolean;
}

export interface Question {
  id?: number;
  position?: number;
  type: QuestionType;
  prompt: string;
  maxMarks?: number;
  options?: QuestionOption[];
  correctAnswer?: boolean;
}

export type AssessmentStatus = 'draft' | 'published' | 'closed';
export type Availability = 'upcoming' | 'open' | 'closed';

export interface AssessmentSummary {
  id: number;
  title: string;
  instructions: string | null;
  class: { id: number; code: string; name: string; campusId: number };
  timeLimitMinutes: number | null;
  attemptLimit: number;
  shuffleQuestions?: boolean;
  opensAt: string | null;
  closesAt: string | null;
  availability: Availability | null;
  /** Students only: their own attempts at this test. */
  myAttempts?: MyAttempts;
  questionCount: number;
  totalMarks: number;
  status?: AssessmentStatus;
  publishedAt?: string | null;
  closedAt?: string | null;
  createdBy?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Assessment extends AssessmentSummary {
  status: AssessmentStatus;
  questions: Question[];
}

export type AttemptStatus = 'in_progress' | 'submitted';
export type SubmitReason = 'student' | 'time_expired' | 'test_closed';

export interface AttemptSummary {
  id: number;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  submitReason: SubmitReason | null;
}

/** A student's standing on one test. The window and limit include any exception they were granted. */
export interface MyAttempts {
  attemptsUsed: number;
  attemptLimit: number;
  opensAt: string;
  closesAt: string;
  inProgressAttemptId: number | null;
  attempts: AttemptSummary[];
}

/** Multiple choice: option id; true/false: boolean; short answer: text. */
export type AnswerValue = number | boolean | string | null;

export interface AttemptQuestion {
  id: number;
  number: number;
  type: QuestionType;
  prompt: string;
  maxMarks: number | null;
  options?: { id: number; text: string }[];
  answer: AnswerValue;
  savedAt: string | null;
  /** Teachers always; students once the results are released. */
  marking?: {
    marks: number | null;
    autoMarked: boolean;
    feedback: string | null;
    /** Option id for multiple choice, true/false for true/false, null for short answers. */
    correctAnswer: number | boolean | null;
  };
}

export interface Attempt extends AttemptSummary {
  /** The server clock when this was sent, so the timer is right even if the device clock is not. */
  serverNow: string;
  assessment: {
    id: number;
    title: string;
    instructions: string | null;
    timeLimitMinutes: number | null;
    class: { id: number; code: string; name: string };
  };
  questions: AttemptQuestion[];
  studentId?: number;
  /** Teachers and administrators only. */
  student?: { id: number; name: string; userCode: string };
  /** null before submission. Students see only "awaiting_release" until the teacher releases results. */
  grade: AttemptGrade | { status: 'awaiting_release' } | null;
}

export type GradeStatus = 'needs_marking' | 'marked' | 'published';

export interface AttemptGrade {
  id: number;
  status: GradeStatus;
  marks: number | null;
  maxMarks: number;
  percent: number | null;
  feedback: string | null;
  releasedAt: string | null;
}

/** A released result, as a student or their parent sees it. */
export interface Result {
  id: number;
  kind: 'test' | 'manual' | 'assignment';
  title: string;
  assessmentId: number | null;
  attemptId: number | null;
  assignmentId: number | null;
  class: { id: number; name: string; code: string };
  marks: number;
  maxMarks: number;
  percent: number;
  feedback: string | null;
  releasedAt: string;
}

export type Participation = 'completed' | 'in_progress' | 'not_attempted';

export interface AssessmentResults {
  assessmentId: number;
  summary: { enrolled: number; completed: number; inProgress: number; notAttempted: number };
  students: {
    student: { id: number; name: string; userCode: string };
    participation: Participation;
    attempts: (AttemptSummary & { grade: { status: GradeStatus; marks: number | null; maxMarks: number } | null })[];
    exception: { opensAt: string | null; closesAt: string | null; extraAttempts: number; reason: string } | null;
  }[];
}

export interface MarkingQueueItem {
  gradeId: number;
  attemptId: number;
  attemptNumber: number;
  submittedAt: string;
  pendingAnswers: number;
  assessment: { id: number; title: string };
  class: { id: number; name: string; code: string };
  student: { id: number; name: string; userCode: string };
}

export type GradebookCellStatus = 'published' | 'marked' | 'needs_marking' | 'not_submitted' | 'missing' | 'not_recorded';

export interface GradebookCell {
  status: GradebookCellStatus;
  gradeId: number | null;
  attemptId: number | null;
  marks: number | null;
  maxMarks: number | null;
  percent: number | null;
}

export interface Gradebook {
  classId: number;
  columns: { key: string; kind: 'test' | 'assignment' | 'manual'; assessmentId?: number; assignmentId?: number; title: string; maxMarks: number; closed: boolean }[];
  rows: { student: { id: number; name: string; userCode: string }; cells: Record<string, GradebookCell>; overall: { percent: number | null; counted: number } }[];
}

export interface ReportItem {
  kind: 'test' | 'assignment' | 'manual';
  title: string;
  maxMarks: number;
  status: 'final' | 'not_final' | 'missing';
  marks: number | null;
  percent: number | null;
  note?: string;
}

export interface ReportSummary {
  percent: number | null;
  final: number;
  notFinal: number;
  missing: number;
}

export interface Report {
  generatedAt: string;
  generatedBy: string;
  filters: { studentId: number | null; classId: number | null; campusId: number | null; academicPeriod: string | null };
  /** Staff reports show unreleased work as "not final"; student and parent reports never include it. */
  includesUnreleased: boolean;
  incomplete: boolean;
  students: {
    student: { id: number; name: string; userCode: string; campus: string };
    classes: {
      class: { id: number; code: string; name: string; subject: string; academicPeriod: string; teacher: string };
      items: ReportItem[];
      summary: ReportSummary;
    }[];
    overall: ReportSummary;
  }[];
}

export interface ReportFilters {
  studentId?: number;
  classId?: number;
  campusId?: number;
  academicPeriod?: string;
}

export type AnnouncementAudience = 'class' | 'campus' | 'academy';

export interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  class: { id: number; name: string; code: string } | null;
  campus: { id: number; name: string } | null;
  roles: Role[] | null;
  status: 'published' | 'archived';
  author: { id: number; name: string };
  publishedAt: string;
  updatedAt: string;
  read?: boolean;
}

export interface NotificationItem {
  id: string;
  kind: 'resource_published' | 'results_released';
  title: string;
  link: string;
  createdAt: string;
  read: boolean;
}

export interface Reminder {
  id: string;
  kind: 'test_closing' | 'assignment_due';
  title: string;
  link: string;
  dueAt: string;
}

export interface Notifications {
  unread: number;
  reminders: Reminder[];
  items: NotificationItem[];
}
