# Database Design

The platform stores its data in **MySQL 8** (8.0 or 8.4 LTS).
The schema implements the relational design in Design Specifications section 2.4: campuses, users, cross-campus access, guardian links, subject classes, enrolments, tests and questions, attempts and answers, exceptions, grades and their history, resources, assignments and submissions, the activity record, announcements and notifications, sessions, settings and the audit log.

## Why MySQL

The Design Specifications name both MongoDB Atlas and MySQL; this implementation uses MySQL.

- Section 2.4 describes a relational design: tables with primary and foreign keys, written so it "can be translated into SQL".
- Its rules are relational constraints that MySQL enforces itself: unique user identifiers and emails, no duplicate active enrolment, every class on exactly one campus, history kept when accounts are deactivated.
- SRS 5.2 requires ACID transactions for multi-step changes, such as a record change together with its audit entry.
  InnoDB transactions and row locks provide this directly.
- Campus isolation, enrolment checks and reports are joins across users, classes and enrolments, which is what a relational database does best.

## Entity relationships

```mermaid
erDiagram
    campuses ||--o{ users : "primary campus"
    campuses ||--o{ subject_classes : hosts
    campuses ||--o{ campus_access : "grants access to"
    users ||--o{ campus_access : "is granted"
    users ||--o{ subject_classes : teaches
    users ||--o{ enrollments : "student in"
    subject_classes ||--o{ enrollments : contains
    users ||--o{ guardian_links : "guardian of"
    users ||--o{ guardian_links : "linked student"
    users ||--o{ sessions : "signs in with"
    users ||--o{ audit_logs : "acts in"
    campuses ||--o{ audit_logs : "scopes"
    campuses ||--o{ id_counters : "numbers users for"
    subject_classes ||--o{ tests : has
    tests ||--o{ questions : contains
    tests ||--o{ attempts : "is sat in"
    users ||--o{ attempts : "student makes"
    attempts ||--o{ responses : holds
    questions ||--o{ responses : "answered in"
    tests ||--o{ assessment_exceptions : allows
    attempts ||--o| grades : "is marked in"
    subject_classes ||--o{ grades : records
    grades ||--o{ grade_history : "changes kept in"
    subject_classes ||--o{ resource_categories : has
    subject_classes ||--o{ resources : has
    resource_categories ||--o{ resources : groups
    subject_classes ||--o{ assignments : sets
    assignments ||--o{ assignment_submissions : receives
    assignments ||--o{ grades : "is marked in"
    users ||--o{ activity_events : "student activity"
    users ||--o{ announcements : writes
    subject_classes ||--o{ announcements : "class audience"
    campuses ||--o{ announcements : "campus audience"
    announcements ||--o{ announcement_reads : "read by"
    users ||--o{ notifications : receives
```

## Tables

### `campuses`

The four campuses: Soesdyke (`SOE`), Diamond (`DIA`), Crane (`CRA`) and Lusignan (`LUS`).
They are inserted by the first migration because they are part of the installation, not something administrators create.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT PK | |
| `code` | CHAR(3) unique | Used in user codes. |
| `name` | VARCHAR unique | |

### `users`

One row per account, for every role.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT PK | Internal id used in URLs. |
| `user_code` | VARCHAR unique | Public id such as `DIA-STU-26-0042`. |
| `campus_id` | FK `campuses` | Primary campus. |
| `name`, `email` | VARCHAR | Email is unique and stored lower-case. |
| `password_hash` | VARCHAR | Argon2id hash; never returned by the API. |
| `role` | ENUM | `admin`, `teacher`, `student`, `parent`. |
| `academy_wide` | BOOLEAN | Four-campus administrator. A CHECK constraint allows it only for `admin`. |
| `status` | ENUM | `active` or `inactive`. Accounts are deactivated, never deleted. |
| `must_change_password` | BOOLEAN | Set for new accounts and password resets. |
| `last_login_at`, `created_by`, `created_at`, `updated_at` | | |

### `id_counters`

Issues the sequence part of user codes, one row per campus, role and year.
The increment is a single atomic statement (`INSERT ... ON DUPLICATE KEY UPDATE last_sequence = LAST_INSERT_ID(last_sequence + 1)`), so two accounts created at the same moment can never get the same code.
The unique index on `users.user_code` is a second guarantee.

### `campus_access`

Explicitly authorises a user to work on a campus other than their primary one (Design Spec 2.4, CampusAccess).

| Column | Notes |
| --- | --- |
| `user_id`, `campus_id` | |
| `access_role` | `admin`, `teacher` or `student`; must match the account role. |
| `status` | `active` or `revoked`. Revoked grants are kept for history. |
| `granted_by`, `revoked_by`, `created_at`, `revoked_at` | |

### `guardian_links`

Verified parent/guardian to student links (Design Spec 2.4, GuardianLink).
A parent can see a student only through a `verified` link; `removed` links are kept for history.

### `subject_classes`

| Column | Notes |
| --- | --- |
| `campus_id` | Exactly one campus per class. |
| `teacher_id` | Assigned teacher. |
| `code` | Unique together with `academic_period`. |
| `name`, `subject`, `academic_period` | |
| `status` | `active` or `archived`; archived classes are read-only. |

### `enrollments`

Links students to classes.
Rows are never deleted; withdrawing sets `status = 'withdrawn'` with `withdrawn_at` and `withdrawn_by`.

### `tests`

Online tests (Design Spec 2.4, Test), one class each.

| Column | Notes |
| --- | --- |
| `class_id` | The class the test belongs to. |
| `title`, `instructions` | |
| `time_limit_minutes` | NULL for an untimed test. |
| `attempt_limit` | Attempts each student may make. |
| `opens_at`, `closes_at` | Can be NULL in a draft. Publishing requires both. |
| `status` | `draft`, `published` or `closed`. Tests are closed, never deleted. |
| `published_by`, `published_at`, `closed_by`, `closed_at`, `created_by`, `created_at`, `updated_at` | |

### `questions`

The questions of a test, in `position` order (Design Spec 2.4, Question).

| Column | Notes |
| --- | --- |
| `test_id`, `position` | Unique together. |
| `question_type` | `multiple_choice`, `true_false` or `short_answer`. |
| `prompt` | |
| `max_marks` | DECIMAL(6,1). Can be NULL in a draft. |
| `options` | JSON list of `{ id, text }` for multiple choice. The option id is its position. |
| `answer_key` | JSON `{ optionIds }` or `{ value }`. The API never sends it to students. |

A change to the questions replaces all rows of the test.
The application allows this only before the test opens, so no attempt can refer to a removed question.

### `attempts`

One student's attempt at a test (Design Spec 2.4, Attempt).

| Column | Notes |
| --- | --- |
| `test_id`, `student_id`, `attempt_number` | Unique together. |
| `status` | `in_progress` or `submitted`. |
| `started_at`, `deadline_at` | `deadline_at` is the start plus the time limit, or the closing date if earlier. |
| `submitted_at`, `submit_reason` | `student`, `time_expired` or `test_closed`. An expired attempt counts as submitted at its deadline. |
| `question_order` | JSON list of `{ questionId, optionIds? }`: this attempt's question order and option order. |
| `open_key` | Generated column: at most one attempt in progress per student and test. |

### `responses`

One row per question of an attempt (Design Spec 2.4, Response).

| Column | Notes |
| --- | --- |
| `attempt_id`, `question_id` | Unique together. |
| `answer` | JSON `{ optionId }`, `{ value }` or `{ text }`; NULL when unanswered. |
| `saved_at` | When the student last saved it. |
| `marks_awarded`, `auto_marked` | NULL until marked. Multiple choice and true/false are marked on submission. |
| `feedback`, `marked_by`, `marked_at` | The teacher's comment on the answer. |

### `assessment_exceptions`

A different window or extra attempts for one student on one test (REQ-56).
`opens_at` and `closes_at` are NULL to keep the test's own dates; `extra_attempts`, `reason` and `granted_by` record the decision. One row per test and student.

### `grades`

One grade per submitted attempt, per student and assignment, or per manual mark (Design Spec 2.4, Grade).

| Column | Notes |
| --- | --- |
| `class_id`, `student_id` | |
| `kind` | `test`, `assignment` or `manual`. |
| `test_id`, `attempt_id` | Tests. `attempt_id` is unique. |
| `assignment_id` | Assignments. Unique with `student_id`. |
| `title` | Manual marks: what the mark is for. |
| `marks`, `max_marks` | `marks` is NULL while answers still need marking. |
| `feedback` | |
| `status` | `needs_marking`, `marked` or `published`. Students and parents see `published` only. |
| `graded_by`, `graded_at`, `published_by`, `published_at` | |

### `grade_history`

Every change to marks or feedback that already existed (REQ-97): `grade_id`, `question_id` (for a single answer, NULL for the whole grade), old and new marks and feedback, `changed_by` and `created_at`.
The audit log also gets a `GRADE_CHANGED` entry in the same transaction.

### `resource_categories`

Categories of a class's resources. `(class_id, name)` is unique; the case-insensitive collation makes "Week 1" and "week 1" the same name.

### `resources`

| Column | Notes |
| --- | --- |
| `class_id`, `category_id` | `category_id` becomes NULL when its category is deleted. |
| `kind` | `file` or `link`. |
| `title`, `description`, `week` | |
| `url` | Links only; always `http://` or `https://`. |
| `stored_path`, `file_name`, `file_size`, `mime_type` | Files only. `stored_path` is relative to the upload folder; `file_name` is the original name. |
| `published`, `version` | `version` goes up when the file is replaced. |
| `status` | `active` or `removed`. Removing hides a resource; nothing is deleted. |

### `assignments`

`class_id`, `title`, `instructions`, `due_at`, `max_marks`, `allow_late`, `allow_resubmission`, `status` (`draft` or `published`), `created_by` and timestamps.

### `assignment_submissions`

Every upload a student makes for an assignment; a resubmission adds a new `version` (unique with `assignment_id` and `student_id`).
Also `stored_path`, `file_name`, `file_size`, `mime_type`, `submitted_at` and `late`.

### `activity_events`

Append-only record of student activity (REQ-123, REQ-124, REQ-130): `student_id`, `class_id`, `category` (`platform_usage` or `assessment_participation`), `event_type` (for example `ATTEMPT_STARTED` or `RESOURCE_OPENED`), `record_type`, `record_id` and `created_at`.
Platform usage is kept apart so that opening a resource is never presented as proof of learning.

### `announcements`

Notices from teachers and administrators (SRS F17).

| Column | Notes |
| --- | --- |
| `author_id`, `title`, `body` | |
| `audience` | `class`, `campus` or `academy`. |
| `class_id`, `campus_id` | Set for class and campus announcements. |
| `roles` | JSON list of roles that see a campus or academy announcement. |
| `status` | `published`, `archived` or `removed`. Nothing is deleted. |
| `published_at`, `updated_at` | |

### `announcement_reads`

Who has read which announcement (REQ-122): primary key `(announcement_id, user_id)` and `read_at`.

### `notifications`

In-platform notifications (REQ-121): `user_id`, `kind` (`resource_published` or `results_released`), `title`, `link` (a page in the app), `created_at` and `read_at`.
Deadline reminders are not stored; they are worked out from tests and assignments when the list is read.

### Uploaded files

Files are not stored in the database.
They live in the upload folder (`UPLOAD_DIR`, default `backend/uploads`, which git ignores) under random names, in `resources/<classId>/` and `submissions/<assignmentId>/`.
Back the folder up together with the database.

### `sessions`

Server-side record of each sign-in.
The cookie carries a signed token naming the session; the row lets the server end it on logout, password change, password reset or deactivation, and enforces the idle timeout through `last_seen_at`.
Sessions that are not revoked, not expired and seen within the idle timeout are the "active sessions" in the administrator activity summary (`GET /api/admin/activity`).

### `settings`

Overrides for the system settings.
Defaults and allowed ranges are defined in code (`backend/src/modules/admin/settings.service.js`), so the table only holds values an administrator changed.

### `audit_logs`

Append-only record of authentication events, denied access, account, permission, class and enrolment changes, and settings changes (REQ-141 to REQ-144).

| Column | Notes |
| --- | --- |
| `actor_id` | Who did it (null for anonymous events such as a failed login with an unknown email). |
| `event_type` | For example `USER_ROLE_CHANGED`. |
| `record_type`, `record_id` | The affected record. |
| `campus_id` | Campus the entry belongs to; campus administrators only see their campuses' entries. |
| `old_value`, `new_value` | JSON snapshots of what changed. |
| `ip`, `created_at` | |

Indexes on `created_at`, `(actor_id, created_at)`, `(event_type, created_at)`, `(campus_id, created_at)` and `(record_type, record_id)` keep searches fast.

## Integrity rules enforced by the database

| Rule | How |
| --- | --- |
| Unique user identifiers and emails | Unique indexes on `users.user_code` and `users.email`. |
| No duplicate active enrolment | Stored generated column `active_key` (1 when active, NULL otherwise) with a unique index on `(student_id, class_id, active_key)`. MySQL has no partial indexes, and NULLs never collide, so any number of withdrawn rows can coexist with one active row. |
| One active campus grant and one verified guardian link per pair | Same generated-column technique on `campus_access` and `guardian_links`. |
| One attempt in progress per student and test | Same technique: `open_key` on `attempts`, unique with `(test_id, student_id)`. |
| One grade per attempt, and per student and assignment | Unique indexes on `grades.attempt_id` and `grades(assignment_id, student_id)`. |
| Class codes unique per academic period | Unique index on `(code, academic_period)`. |
| Academy-wide access only for administrators | CHECK constraint on `users`. |
| History survives deactivation | Foreign keys without cascading deletes; the application never deletes users, classes or enrolments. |
| Audit entries cannot change | `BEFORE UPDATE` and `BEFORE DELETE` triggers on `audit_logs` raise an error. |

Every multi-step change runs in one transaction together with its audit entry.

## Migrations and seed data

Migrations live in `backend/src/db/migrations` and run with Knex:

```bash
npm run migrate            # apply all pending migrations
npm run migrate:status     # list applied and pending migrations
npm run migrate:rollback   # roll everything back (development only)
npm run seed               # replace all data with the demo school (refuses in production)
npm run db:reset           # rollback, migrate and seed in one go
```

Never edit a migration that has already been shared; add a new one instead.

### Audit triggers and MySQL privileges

When binary logging is on (the default in MySQL 8), a user without the `SUPER` privilege may only create triggers if `log_bin_trust_function_creators` is enabled.
If the migration user lacks that right, the migration prints a warning and continues without the two `audit_logs` triggers; the API still never edits or deletes audit entries.
To install the triggers, run once as the MySQL root user:

```sql
SET GLOBAL log_bin_trust_function_creators = 1;
```

Then run `npm run migrate:rollback && npm run migrate`.

## Conventions

`snake_case` names, `INT UNSIGNED` foreign keys, `DATETIME(3)` timestamps in UTC, a `status` column instead of deleting rows, and the generated-column technique for "only one active row" rules.
