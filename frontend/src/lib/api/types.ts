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
  opensAt: string | null;
  closesAt: string | null;
  availability: Availability | null;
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
