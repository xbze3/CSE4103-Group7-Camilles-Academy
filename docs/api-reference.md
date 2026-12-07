# API Reference

This is the REST API for the Camille's Academy E-Learning Management Platform prototype.
It covers authentication, users, campuses, administration, classes, enrolment, online tests and attempts, marking and the gradebook, resources, assignments, academic reports, and announcements and notifications.

- Base URL (local): `http://localhost:4000/api`
- All request and response bodies are JSON.
- Field names are `camelCase`.
- Timestamps are ISO 8601 strings in UTC, for example `2026-11-16T18:00:50.084Z`.

## Conventions

### Authentication

Sign in with `POST /api/auth/login`.
The server answers with an httpOnly cookie named `dia_session`; the browser stores it and sends it back automatically when requests are made with credentials.
The token is never exposed to JavaScript.

- Every endpoint except `POST /api/auth/login` and `GET /api/health` requires a valid session.
- A session expires after `sessionTimeoutMinutes` of inactivity (30 by default, see [Settings](#settings)) and is renewed on every request.
- A session also has an absolute lifetime of `SESSION_MAX_AGE_HOURS` (12 by default).
- Role, status and campus changes made by an administrator apply to the user's very next request.
- Accounts created or reset by an administrator carry a temporary password.
  Until the user changes it, every endpoint except `GET /api/auth/me`, `POST /api/auth/logout` and `POST /api/auth/change-password` answers `403 PASSWORD_CHANGE_REQUIRED`.

### Browser requests

- Send requests with credentials (`fetch(url, { credentials: 'include' })`).
- State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) from a browser must come from the API's own origin or an origin listed in `CORS_ORIGINS`; anything else gets `403 ORIGIN_NOT_ALLOWED`.
- The simplest setup is to proxy `/api` through the frontend dev server (see `frontend/README.md`).

### Success responses

Single records and actions:

```json
{ "data": { "id": 7, "name": "..." } }
```

Lists are paginated with `page` (default 1) and `pageSize` (default 20, maximum 100):

```json
{
  "data": [{ "id": 7 }, { "id": 8 }],
  "meta": { "page": 1, "pageSize": 20, "total": 2, "totalPages": 1 }
}
```

`204 No Content` responses have no body.

### Error responses

Every error has the same shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid data.",
    "details": [{ "location": "body", "path": "email", "message": "Enter a valid email address." }],
    "requestId": "8a3c6f0e-2d55-4c1e-9f7a-1b2c3d4e5f60"
  }
}
```

- `code` is stable and meant for program logic; `message` is safe to show to users.
- `details` is present only when there is something specific to point at.
- `requestId` matches the `X-Request-Id` response header and the server log.
- Unexpected failures return `500 INTERNAL_ERROR` without technical details.

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_CAMPUS`, `INVALID_TEACHER`, `INVALID_STUDENTS`, `INVALID_GUARDIAN_LINK`, `INVALID_ACADEMY_WIDE`, `ACCESS_ROLE_MISMATCH`, `NOT_PUBLISHABLE`, `INVALID_ANSWER`, `INVALID_EXCEPTION`, `NOT_ENROLLED`, `NOT_PUBLISHED`, `INVALID_MARKS`, `FILE_REQUIRED`, `UNSUPPORTED_FILE`, `EMPTY_FILE`, `INVALID_UPLOAD`, `INVALID_RESOURCE`, `DUPLICATE_CATEGORY`, `NOTHING_TO_REPORT`, `REPORT_TOO_LARGE`, `FILTER_REQUIRED`, `STUDENT_REQUIRED`, `INVALID_ANNOUNCEMENT` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `SESSION_EXPIRED` |
| 403 | `FORBIDDEN`, `PASSWORD_CHANGE_REQUIRED`, `CAMPUS_OUT_OF_SCOPE`, `CANNOT_MODIFY_SELF`, `ORIGIN_NOT_ALLOWED` |
| 404 | `NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `CLASS_CODE_TAKEN`, `CLASS_ARCHIVED`, `ALREADY_ENROLLED`, `LINK_EXISTS`, `ACCESS_EXISTS`, `ACCESS_ALREADY_REVOKED`, `PRIMARY_CAMPUS`, `USER_HAS_DEPENDENCIES`, `LAST_ACADEMY_ADMIN`, `PASSWORD_UNCHANGED`, `CONFLICT`, `ALREADY_PUBLISHED`, `ALREADY_CLOSED`, `ASSESSMENT_OPENED`, `ASSESSMENT_NOT_OPEN`, `ASSESSMENT_CLOSED`, `ATTEMPT_LIMIT_REACHED`, `ATTEMPT_SUBMITTED`, `ATTEMPT_EXPIRED`, `ATTEMPT_IN_PROGRESS`, `GRADE_EXISTS`, `MARK_THE_ANSWERS`, `LATE_NOT_ALLOWED`, `ALREADY_SUBMITTED`, `ALREADY_MARKED`, `HAS_SUBMISSIONS`, `MARKS_ABOVE_MAXIMUM` |
| 413 | `PAYLOAD_TOO_LARGE`, `FILE_TOO_LARGE` |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` |

### Roles and scope

There are four roles: `admin`, `teacher`, `student` and `parent`.
Administrators are either campus administrators or academy-wide (four-campus) administrators (`academyWide: true`).

Every request is checked twice:

1. **Role check** - may this kind of user call the endpoint at all?
   A failed role check is `403 FORBIDDEN`.
2. **Scope check** - is this specific record theirs?
   - Academy-wide administrators: all four campuses.
   - Campus administrators: their own campus, plus campuses explicitly granted to them.
   - Teachers: the classes assigned to them (on their campus, or on a campus they were granted).
   - Students: the classes they are actively enrolled in.
   - Parents: students an administrator has verified and linked to them.

A record outside the caller's scope answers `404 NOT_FOUND`, exactly as if it did not exist, so changing an id in a request reveals nothing about other campuses.
Denied requests are recorded in the audit log.

### User object

```json
{
  "id": 12,
  "userCode": "DIA-STU-26-0042",
  "name": "Kezia Franklin",
  "email": "kezia.franklin@camilles.test",
  "role": "student",
  "campusId": 2,
  "academyWide": false,
  "status": "active",
  "mustChangePassword": false,
  "lastLoginAt": "2026-11-16T18:00:50.084Z",
  "createdAt": "2026-11-16T18:00:39.431Z",
  "updatedAt": "2026-11-16T18:00:39.431Z"
}
```

`userCode` is generated by the server: campus code, role code (`ADM`, `TEA`, `STU`, `PAR`), the two-digit year and a sequence number.
Users can sign in with either their `userCode` or their email.

### Class object

```json
{
  "id": 3,
  "code": "DIA-F4-MATH",
  "name": "Form 4 Mathematics",
  "subject": "Mathematics",
  "academicPeriod": "2026-2027 Term 1",
  "status": "active",
  "campus": { "id": 2, "code": "DIA", "name": "Diamond" },
  "teacher": { "id": 11, "userCode": "DIA-TEA-26-0001", "name": "Shondell Williams" },
  "archivedAt": null,
  "createdAt": "2026-11-16T18:00:39.540Z",
  "updatedAt": "2026-11-16T18:00:39.540Z",
  "activeEnrollments": 4
}
```

`activeEnrollments` is included for administrators and teachers, not for students.

## Health

### `GET /api/health`

Public.
Returns `200 { "data": { "status": "ok", "database": "ok" } }`, or `503` with `"database": "unreachable"` when MySQL cannot be reached.

## Authentication

### `POST /api/auth/login`

Public, limited to `LOGIN_RATE_LIMIT` attempts per IP address and `LOGIN_ACCOUNT_RATE_LIMIT` failed attempts per identifier (user ID or email, any case) per 15 minutes (`429 RATE_LIMITED` after that; successful logins do not count towards the per-identifier limit).

```json
{ "identifier": "DIA-STU-26-0001 or kezia.franklin@camilles.test", "password": "..." }
```

`200` sets the session cookie and returns:

```json
{
  "data": {
    "user": { "...": "user object", "campusAccess": [{ "campusId": 3, "accessRole": "teacher" }] },
    "dashboard": "/student",
    "mustChangePassword": false
  }
}
```

`dashboard` is one of `/admin`, `/teacher`, `/student` or `/parent`.
Wrong password, unknown account and deactivated account all return the same `401 INVALID_CREDENTIALS`.

### `POST /api/auth/logout`

Ends the current session and clears the cookie.
Returns `204`.

### `GET /api/auth/me`

Returns the same `data` shape as login for the signed-in user.

### `POST /api/auth/change-password`

```json
{ "currentPassword": "...", "newPassword": "at least 8 characters" }
```

Returns the same `data` shape as login, with `mustChangePassword: false`.
All of the user's other sessions are ended; the current one stays signed in.
Errors: `400 VALIDATION_ERROR` (wrong current password or too-short new password), `409 PASSWORD_UNCHANGED`, `429 RATE_LIMITED`.
Failed attempts are limited to 10 per account per 15 minutes, so a stolen session cannot be used to guess the password.

## Users

All user endpoints require an administrator.
Campus administrators work only with accounts whose primary campus is in their scope.
Only academy-wide administrators can create, edit or reset administrator accounts.

### `POST /api/users`

```json
{
  "name": "Jordan Example",
  "email": "jordan@camilles.test",
  "role": "student",
  "campusId": 2,
  "academyWide": false,
  "temporaryPassword": "optional, at least 8 characters"
}
```

`201` returns `{ "data": { "user": { ... }, "temporaryPassword": "epA2PHsTn2PQmt" } }`.
The temporary password is generated when not supplied and is shown only in this response.
The user must change it at first sign-in.
Errors: `403 CAMPUS_OUT_OF_SCOPE`, `400 INVALID_CAMPUS`, `400 INVALID_ACADEMY_WIDE`, `409 EMAIL_TAKEN`.

### `GET /api/users`

Query: `role`, `campusId`, `status` (`active` or `inactive`), `q` (searches name, email and user code), `page`, `pageSize`.
Returns a paginated list of user objects, sorted by name.

### `GET /api/users/:id`

Returns the user object plus `campusAccess`, the user's cross-campus grants (active and revoked).

### `PATCH /api/users/:id`

Any subset of:

```json
{ "name": "...", "email": "...", "role": "teacher", "campusId": 3, "status": "inactive", "academyWide": true }
```

Returns the updated user.
Accounts are deactivated (`status: "inactive"`), never deleted; deactivation ends the user's sessions immediately and keeps their academic history.

Rules:

- Administrators cannot change their own role, campus, status or academy-wide flag (`403 CANNOT_MODIFY_SELF`).
- The last active academy-wide administrator cannot be removed (`409 LAST_ACADEMY_ADMIN`).
- Changing the role or campus of someone with active enrolments, active classes taught or verified guardian links is refused until those are resolved (`409 USER_HAS_DEPENDENCIES`, with counts in `details`).

### `POST /api/users/:id/reset-password`

Body `{}` or `{ "temporaryPassword": "..." }`.
Returns `{ "data": { "temporaryPassword": "..." } }`, ends the user's sessions and requires a password change at next sign-in.

### Cross-campus access

A user's primary campus is `campusId`.
To let someone work on another campus, an academy-wide administrator grants campus access with an access role that matches the account role.

| Endpoint | Who | Purpose |
| --- | --- | --- |
| `GET /api/users/:id/campus-access` | Admin | List grants (active and revoked). |
| `POST /api/users/:id/campus-access` | Academy-wide admin | Grant `{ "campusId": 3, "accessRole": "teacher" }`. Returns `201` with the grant. |
| `DELETE /api/users/:id/campus-access/:accessId` | Academy-wide admin | Revoke a grant (`204`). The record is kept as `revoked`. |

Errors: `400 ACCESS_ROLE_MISMATCH`, `409 PRIMARY_CAMPUS`, `409 ACCESS_EXISTS`, `409 ACCESS_ALREADY_REVOKED`.

## Campuses

The four campuses (Soesdyke `SOE`, Diamond `DIA`, Crane `CRA`, Lusignan `LUS`) are installed by the database migration and cannot be created or deleted through the API.

### `GET /api/campuses`

Admin.
Returns the campuses in the caller's scope with head counts:

```json
{
  "data": [
    {
      "id": 2,
      "code": "DIA",
      "name": "Diamond",
      "counts": {
        "students": 4,
        "teachers": 2,
        "parents": 1,
        "admins": 2,
        "activeClasses": 2,
        "archivedClasses": 0,
        "activeEnrollments": 8
      }
    }
  ]
}
```

### `GET /api/campuses/:id/overview`

Admin.
Optional query `academicPeriod`.
Returns `{ campus, counts, teachers: [user], classes: [class] }` for one campus.

## Administration

### `GET /api/admin/overview`

Academy-wide administrators only.
Returns `{ campuses: [{ id, code, name, counts }], totals: counts }` across all four campuses.

### `GET /api/admin/activity`

Admin.
System activity summary for monitoring (REQ-148), built from the audit log and the live sessions.
Query: `from`, `to` (ISO dates; default the last 7 days up to now), `campusId`.
Campus administrators only see activity on their campuses, and asking for another campus answers `403 CAMPUS_OUT_OF_SCOPE`.
Failed sign-ins with an unknown email or user ID belong to no campus, so only academy-wide administrators see them.

```json
{
  "data": {
    "from": "2026-11-20T18:00:00.000Z",
    "to": "2026-11-27T18:00:00.000Z",
    "campusId": null,
    "signIns": { "succeeded": 42, "failed": 3, "distinctUsers": 17 },
    "accessDenied": 2,
    "activeSessions": 5,
    "activeUsers": 4,
    "events": [
      { "eventType": "AUTH_LOGIN_SUCCEEDED", "count": 42 },
      { "eventType": "USER_CREATED", "count": 6 }
    ]
  }
}
```

- `signIns.distinctUsers` counts the different accounts that signed in during the period.
- `activeSessions` and `activeUsers` are sessions (and their accounts) that are signed in right now: not logged out, not expired and active within the session timeout.
- `events` counts every audit event type recorded in the period (see the event types under the audit log below).

### Settings

| Endpoint | Who |
| --- | --- |
| `GET /api/admin/settings` | Admin |
| `PUT /api/admin/settings` | Academy-wide admin |

`GET` returns a list of settings:

```json
{
  "data": [
    {
      "key": "sessionTimeoutMinutes",
      "value": 30,
      "default": 30,
      "min": 5,
      "max": 240,
      "description": "Minutes of inactivity before a session expires (REQ-13)."
    }
  ]
}
```

`PUT` takes any subset of `{ "sessionTimeoutMinutes": 45, "uploadMaxSizeMb": 25, "defaultAttemptLimit": 2 }` and returns the full list.
Values must be whole numbers inside their range.

| Key | Default | Range | Used by |
| --- | --- | --- | --- |
| `sessionTimeoutMinutes` | 30 | 5 - 240 | Session idle timeout |
| `uploadMaxSizeMb` | 50 | 1 - 100 | Resource and assignment uploads (teammates) |
| `defaultAttemptLimit` | 1 | 1 - 10 | New tests (teammates) |

### `GET /api/admin/audit-logs`

Admin.
Query: `from`, `to` (ISO dates), `actorId`, `eventType`, `recordType`, `recordId`, `campusId`, `page`, `pageSize`.
Results are newest first.
Campus administrators only see entries for their campuses.

```json
{
  "data": [
    {
      "id": 41,
      "eventType": "USER_ROLE_CHANGED",
      "actor": { "id": 1, "userCode": "DIA-ADM-26-0001", "name": "Camille Persaud" },
      "recordType": "user",
      "recordId": "12",
      "campusId": 2,
      "oldValue": { "role": "student" },
      "newValue": { "role": "teacher" },
      "ip": "127.0.0.1",
      "createdAt": "2026-11-16T18:10:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

Event types: `AUTH_LOGIN_SUCCEEDED`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `AUTH_SESSION_EXPIRED`, `AUTH_PASSWORD_CHANGED`, `ACCESS_DENIED`, `USER_CREATED`, `USER_UPDATED`, `USER_ROLE_CHANGED`, `USER_CAMPUS_CHANGED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_RESET`, `CAMPUS_ACCESS_GRANTED`, `CAMPUS_ACCESS_REVOKED`, `GUARDIAN_LINK_CREATED`, `GUARDIAN_LINK_UPDATED`, `CLASS_CREATED`, `CLASS_UPDATED`, `CLASS_ARCHIVED`, `ENROLLMENTS_CREATED`, `ENROLLMENT_UPDATED`, `SETTINGS_UPDATED`.
Audit entries can never be edited or deleted.

## Parent and guardian links

A parent can only see a student after an administrator verifies and links them.

### `POST /api/parent-links`

Admin.
`{ "guardianId": 9, "studentId": 12 }` creates a verified link.
Both accounts must be active, on the administrator's campuses, with roles `parent` and `student`.
Errors: `400 INVALID_GUARDIAN_LINK`, `409 LINK_EXISTS`.

### `GET /api/parent-links`

Admin or parent.
Administrators can filter by `guardianId`, `studentId`, `status` and `campusId` (the student's campus); a parent always gets only their own verified links (their children).

```json
{
  "data": [
    {
      "id": 4,
      "status": "verified",
      "guardian": { "id": 9, "userCode": "DIA-PAR-26-0001", "name": "Winston Franklin" },
      "student": { "id": 12, "userCode": "DIA-STU-26-0001", "name": "Kezia Franklin", "campusId": 2 },
      "verifiedBy": 1,
      "verifiedAt": "2026-11-16T18:00:39.500Z",
      "removedBy": null,
      "removedAt": null
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

### `PATCH /api/parent-links/:id`

Admin.
`{ "status": "removed" }` cuts off access immediately; `{ "status": "verified" }` restores it.

## Classes

### `POST /api/classes`

Admin (campus in scope).

```json
{
  "campusId": 2,
  "teacherId": 11,
  "code": "DIA-F4-MATH",
  "name": "Form 4 Mathematics",
  "subject": "Mathematics",
  "academicPeriod": "2026-2027 Term 1"
}
```

`code` is upper-cased and may contain letters, digits and dashes; it must be unique within the academic period.
The teacher must be an active teacher on the class's campus, or have teacher access granted for it.
Errors: `403 CAMPUS_OUT_OF_SCOPE`, `400 INVALID_CAMPUS`, `400 INVALID_TEACHER`, `409 CLASS_CODE_TAKEN`.

### `GET /api/classes`

Admin.
Query: `campusId`, `teacherId`, `academicPeriod`, `status` (`active` or `archived`), `q` (name, code or subject), `page`, `pageSize`.

### `GET /api/classes/:id`

Admin (campus in scope), the class teacher, or an actively enrolled student.

### `PATCH /api/classes/:id`

Admin.
Any subset of `teacherId`, `code`, `name`, `subject`, `academicPeriod`.
The campus of a class cannot change.
Archived classes answer `409 CLASS_ARCHIVED`.

### `POST /api/classes/:id/archive`

Admin.
Makes the class read-only.
Enrolments, grades and history are kept for reports.

### `GET /api/classes/:id/students`

Admin or the class teacher.
Query `status`: `active` (default), `withdrawn` or `all`.

```json
{
  "data": [
    {
      "id": 21,
      "studentId": 12,
      "classId": 3,
      "status": "active",
      "enrolledAt": "2026-11-16T18:00:39.600Z",
      "enrolledBy": 1,
      "withdrawnAt": null,
      "withdrawnBy": null,
      "student": {
        "id": 12,
        "userCode": "DIA-STU-26-0001",
        "name": "Kezia Franklin",
        "email": "kezia.franklin@camilles.test",
        "status": "active"
      }
    }
  ]
}
```

### `GET /api/me/classes`

Teacher or student.
Teachers get the classes they teach; students get the classes they are actively enrolled in.
Query `status`: `active` (default), `archived` or `all`.

## Enrolments

### `POST /api/enrollments`

Admin.
Enrols one or more students (up to 500) in a class:

```json
{ "classId": 3, "studentIds": [12, 13, 14] }
```

```json
{
  "data": {
    "classId": 3,
    "enrolled": [{ "enrollmentId": 40, "studentId": 13 }],
    "skipped": [{ "studentId": 12, "reason": "ALREADY_ENROLLED" }]
  }
}
```

- Students who are already enrolled are skipped, not treated as errors.
- Status is `201` when at least one student was enrolled, otherwise `200`.
- If any student is invalid, nothing is enrolled and the response is `400 INVALID_STUDENTS` with one entry per problem in `details`: `NOT_FOUND` (missing or outside your campuses), `NOT_A_STUDENT`, `INACTIVE_ACCOUNT` or `CAMPUS_MISMATCH` (the student belongs to another campus and has no access granted to this one).
- Archived classes answer `409 CLASS_ARCHIVED`.

### `GET /api/enrollments`

Admin.
Query: `classId`, `studentId`, `campusId`, `academicPeriod`, `status`, `page`, `pageSize`.
`campusId` and `academicPeriod` filter by the class's campus and period.
Each item includes `student` and `class` summaries.

### `GET /api/enrollments/:id`

Admin.

### `PATCH /api/enrollments/:id`

Admin.
`{ "status": "withdrawn" }` removes the student's access to the class immediately (their records are kept).
`{ "status": "active" }` reactivates it, or answers `409 ALREADY_ENROLLED` if the student has since been enrolled again.

## Assessments

Online tests (Design Spec 3.2.5).
Each test belongs to one class.
The class teacher creates and manages it.
The campus administrators of the class can read it.
Students see the published tests of the classes they are actively enrolled in.

### Assessment object

```json
{
  "data": {
    "id": 7,
    "title": "Algebra quiz 1",
    "instructions": "Answer every question.",
    "class": { "id": 3, "code": "DIA-F4-MATH", "name": "Form 4 Mathematics", "campusId": 2 },
    "timeLimitMinutes": 20,
    "attemptLimit": 2,
    "shuffleQuestions": false,
    "opensAt": "2026-12-01T13:00:00.000Z",
    "closesAt": "2026-12-08T13:00:00.000Z",
    "availability": "open",
    "questionCount": 3,
    "totalMarks": 5,
    "status": "published",
    "publishedAt": "2026-11-30T15:20:11.104Z",
    "closedAt": null,
    "createdBy": 5,
    "createdAt": "2026-11-30T15:02:47.513Z",
    "updatedAt": "2026-11-30T15:20:11.104Z",
    "questions": [
      {
        "id": 21,
        "position": 1,
        "type": "multiple_choice",
        "prompt": "Solve for x: 2x + 6 = 14",
        "maxMarks": 2,
        "options": [
          { "id": 1, "text": "x = 3", "correct": false },
          { "id": 2, "text": "x = 4", "correct": true }
        ]
      },
      { "id": 22, "position": 2, "type": "true_false", "prompt": "3(x + 2) is equal to 3x + 6.", "maxMarks": 1, "correctAnswer": true },
      { "id": 23, "position": 3, "type": "short_answer", "prompt": "Explain how you checked your answer.", "maxMarks": 2 }
    ]
  }
}
```

- `status` is `draft`, `published` or `closed`.
- `availability` is `upcoming`, `open` or `closed` for a published or closed test, and `null` for a draft.
- `timeLimitMinutes` is `null` for an untimed test.
- `shuffleQuestions` gives each attempt its own order of questions and of multiple-choice options. It can be set when creating or editing a test.
- `questions` includes the answer keys. Only the single-test responses include it. Lists leave it out.

### Questions and dates

Send `questions` as a complete list.
The list replaces all the questions of the test.

| `type` | Fields |
| --- | --- |
| `multiple_choice` | `prompt`, `maxMarks`, `options`: up to 10 items of `{ "text", "correct" }` |
| `true_false` | `prompt`, `maxMarks`, `correctAnswer` |
| `short_answer` | `prompt`, `maxMarks` |

- `maxMarks` is a positive number up to 1000, in steps of 0.5.
- A draft can hold questions without marks or answers. Publishing checks them.
- A test can have up to 100 questions.
- Dates are ISO 8601 strings with a time zone offset, for example `2026-12-01T09:00:00-04:00`. A date without an offset is rejected.

### `POST /api/assessments`

Class teacher.
Saves a new draft:

```json
{
  "classId": 3,
  "title": "Algebra quiz 1",
  "instructions": "Answer every question.",
  "timeLimitMinutes": 20,
  "attemptLimit": 2,
  "opensAt": "2026-12-01T09:00:00-04:00",
  "closesAt": "2026-12-08T09:00:00-04:00",
  "questions": []
}
```

- Only `classId` and `title` are required.
- `attemptLimit` defaults to the `defaultAttemptLimit` setting.
- The response is `201` with the assessment object.
- A class that the caller does not teach answers `404 NOT_FOUND`.
- An archived class answers `409 CLASS_ARCHIVED`.

### `GET /api/assessments/:id`

Class teacher or campus administrator.
Returns the assessment object with its questions and answer keys.

### `PATCH /api/assessments/:id`

Class teacher.
Any subset of `title`, `instructions`, `timeLimitMinutes`, `attemptLimit`, `opensAt`, `closesAt` and `questions`.

- A draft can change freely.
- A published test must stay ready to publish. If a change breaks a publishing check, the response is `400 NOT_PUBLISHABLE` and nothing changes.
- Before a published test opens, all fields can change.
- After it opens, `questions` and `opensAt` are fixed. A change to them answers `409 ASSESSMENT_OPENED`.
- A closed test answers `409 ASSESSMENT_CLOSED`.

### `POST /api/assessments/:id/publish`

Class teacher.
An optional body `{ "opensAt": "...", "closesAt": "..." }` replaces the saved dates.
Without an opening date, the test opens immediately.

Publishing checks that:

- the test has at least one question
- every question has marks
- every multiple-choice question has at least two options and exactly one correct option
- every true/false question has a correct answer
- the closing date is after the opening date and in the future
- the time limit is not longer than the test stays open.

If a check fails, the response is `400 NOT_PUBLISHABLE` and `details` lists every problem:

```json
{
  "error": {
    "code": "NOT_PUBLISHABLE",
    "message": "The test is not ready to publish. Fix the problems listed.",
    "details": [
      { "path": "closesAt", "message": "Set the closing date." },
      { "path": "questions.1.correctAnswer", "message": "Choose the correct answer." }
    ],
    "requestId": "5b0c..."
  }
}
```

A test that is already published answers `409 ALREADY_PUBLISHED`.

### `POST /api/assessments/:id/close`

Class teacher.
Closes a published test before its closing date.
A closed test is read-only.
A draft answers `409 NOT_PUBLISHED`, and a closed test answers `409 ALREADY_CLOSED`.

### `GET /api/classes/:classId/assessments`

Class teacher or campus administrator.
Lists the tests of the class, newest first, without questions.
Query `status`: `draft`, `published` or `closed`.

### `GET /api/me/assessments`

Student.
Lists the published and closed tests of the classes the student is actively enrolled in, by closing date.
Query `availability`: `upcoming`, `open`, `closed` or `all` (default).
Each item has `id`, `title`, `instructions`, `class`, `timeLimitMinutes`, `attemptLimit`, `opensAt`, `closesAt`, `availability`, `questionCount` and `totalMarks`.
Items never include questions or answers.

Each item also has `myAttempts`, the student's own standing on the test:

```json
{
  "attemptsUsed": 1,
  "attemptLimit": 2,
  "opensAt": "2026-12-01T13:00:00.000Z",
  "closesAt": "2026-12-08T13:00:00.000Z",
  "inProgressAttemptId": null,
  "attempts": [{ "id": 4, "attemptNumber": 1, "status": "submitted", "startedAt": "...", "deadlineAt": "...", "submittedAt": "...", "submitReason": "student" }]
}
```

`attemptLimit`, `opensAt` and `closesAt` here include any exception the teacher granted this student.

## Attempts

Students taking tests (REQ-56 to REQ-67).
The server enforces four integrity controls:

| Control | Rule |
| --- | --- |
| Testing window | No attempt starts before `opensAt`, after `closesAt` or once the teacher closes the test, unless the student has an exception. |
| Attempt limit | No more attempts than `attemptLimit` plus any extra attempts granted. Parallel start requests create one attempt. |
| Time limit | An attempt's `deadlineAt` is the start plus the time limit, or the closing date if that comes first. Answers are refused after it, with 5 seconds' grace for slow connections. |
| Question shuffling | With `shuffleQuestions`, each attempt has its own fixed order of questions and options. |

An attempt closes itself: when it is read or written after its deadline, it is submitted with the answers saved so far (`submitReason: "time_expired"`).
Closing a test submits attempts still in progress (`submitReason: "test_closed"`).
Starting, submitting and running out of time are recorded as assessment participation in `activity_events`.

### Attempt object

```json
{
  "data": {
    "id": 4,
    "attemptNumber": 1,
    "status": "in_progress",
    "startedAt": "2026-12-02T14:01:10.204Z",
    "deadlineAt": "2026-12-02T14:21:10.204Z",
    "submittedAt": null,
    "submitReason": null,
    "serverNow": "2026-12-02T14:05:33.871Z",
    "assessment": { "id": 7, "title": "Algebra quiz 1", "instructions": "...", "timeLimitMinutes": 20, "class": { "id": 3, "code": "DIA-F4-MATH", "name": "Form 4 Mathematics" } },
    "questions": [
      { "id": 22, "number": 1, "type": "true_false", "prompt": "...", "maxMarks": 1, "answer": true, "savedAt": "..." },
      { "id": 21, "number": 2, "type": "multiple_choice", "prompt": "...", "maxMarks": 2, "options": [{ "id": 2, "text": "x = 4" }, { "id": 1, "text": "x = 3" }], "answer": null, "savedAt": null }
    ],
    "grade": null
  }
}
```

- `questions` are in this attempt's order and never include answer keys while the student is answering.
- `answer` is an option id (multiple choice), `true`/`false`, or text (short answer); `null` when unanswered.
- `serverNow` lets the page run its timer on the server's clock.
- `grade` is `null` before submission. For a student it is `{ "status": "awaiting_release" }` until the teacher releases results; then it holds `marks`, `maxMarks`, `percent` and `feedback`, and each question gains `marking` (marks, comment and the correct answer).
- Teachers and administrators always see `grade` and `marking`, plus `student` (`id`, `name`, `userCode`).

### `POST /api/assessments/:id/attempts`

Student enrolled in the class.
Starts a new attempt (`201`), or returns the one already in progress (`200`).
Answers `409 ASSESSMENT_NOT_OPEN`, `409 ASSESSMENT_CLOSED` or `409 ATTEMPT_LIMIT_REACHED` when a control refuses it.

### `GET /api/attempts/:id`

The student who owns it, the class teacher or a campus administrator.

### `PATCH /api/attempts/:id/responses`

The student who owns it. Saves some or all answers; each call replaces only the answers it names.

```json
{ "responses": [{ "questionId": 22, "answer": true }, { "questionId": 23, "answer": "Because..." }] }
```

Answers `400 INVALID_ANSWER` when an answer does not suit its question, `409 ATTEMPT_SUBMITTED` after submission and `409 ATTEMPT_EXPIRED` after the deadline (the attempt is then submitted).

### `POST /api/attempts/:id/submit`

The student who owns it. Body `{ "confirm": true }`. Submitted answers can never change.

### `POST /api/assessments/:id/exceptions`

Class teacher. Gives one enrolled student a different window and/or extra attempts; granting again replaces it.

```json
{ "studentId": 13, "opensAt": "2026-12-03T08:00:00-04:00", "closesAt": null, "extraAttempts": 1, "reason": "Absent with a medical note." }
```

At least one of the dates or `extraAttempts` is required. Recorded in the audit log as `ASSESSMENT_EXCEPTION_GRANTED`.

### `GET /api/assessments/:id/results`

Class teacher or campus administrator. Participation for the test (REQ-125 to REQ-128):

```json
{
  "data": {
    "assessmentId": 7,
    "summary": { "enrolled": 4, "completed": 2, "inProgress": 0, "notAttempted": 2 },
    "students": [
      {
        "student": { "id": 13, "name": "Kezia Franklin", "userCode": "DIA-STU-26-0001" },
        "participation": "completed",
        "attempts": [{ "id": 4, "attemptNumber": 1, "status": "submitted", "grade": { "status": "marked", "marks": 4.5, "maxMarks": 5 } }],
        "exception": null
      }
    ]
  }
}
```

## Marking and the gradebook

SRS F12 to F14.
Multiple-choice and true/false answers are marked when an attempt is submitted; an unanswered question scores zero; an answered short answer waits for the teacher.
A grade moves from `needs_marking` to `marked` to `published` (released).
Students and parents only ever see released grades.
Every change to marks that already existed is kept in `grade_history` and written to the audit log as `GRADE_CHANGED`.

### `GET /api/grading/queue`

Class teachers (their classes) and administrators (their campuses). Attempts with short answers waiting for marks, oldest first, each with `attemptId`, `assessment`, `class`, `student`, `submittedAt` and `pendingAnswers`.

### `PUT /api/attempts/:id/marks`

Class teacher. Marks answers, corrects automatic marks and gives feedback; answers with the attempt as the teacher sees it.

```json
{ "responses": [{ "questionId": 23, "marks": 1.5, "feedback": "Say what each side equals." }], "feedback": "Good work." }
```

Marks run from 0 to the question's maximum in steps of 0.5 (`400 INVALID_MARKS`).

### `POST /api/grades/publish`

Class teacher. Releases marked results: `{ "assessmentId": 7 }` for a test, or `{ "classId": 3, "title": "Oral presentation" }` for a column of manual marks.
Answers `{ "published": 2, "stillNeedMarking": 1 }`; unmarked attempts are not released.

### `GET /api/classes/:classId/gradebook`

Class teacher or campus administrator.
One column per published test, published assignment and manual mark title; one row per enrolled student.
For a test the highest marked attempt counts.

```json
{
  "data": {
    "classId": 3,
    "columns": [{ "key": "test:7", "kind": "test", "assessmentId": 7, "title": "Algebra quiz 1", "maxMarks": 5, "closed": false }],
    "rows": [
      {
        "student": { "id": 13, "name": "Kezia Franklin", "userCode": "DIA-STU-26-0001" },
        "cells": { "test:7": { "status": "published", "gradeId": 9, "attemptId": 4, "marks": 4.5, "maxMarks": 5, "percent": 90 } },
        "overall": { "percent": 90, "counted": 1 }
      }
    ]
  }
}
```

Cell `status` is `published`, `marked`, `needs_marking`, `not_submitted`, `missing` (the deadline passed with nothing handed in) or `not_recorded` (manual columns). Missing and unmarked work is never counted as zero; `overall` only counts work with marks (REQ-99).

### `POST /api/classes/:classId/grades/manual`

Class teacher. A mark for work done outside the platform, saved unreleased:
`{ "studentId": 13, "title": "Oral presentation", "maxMarks": 10, "marks": 8, "feedback": null }`.
A second mark with the same title for the same student answers `409 GRADE_EXISTS`.

### `PATCH /api/grades/:id`

Class teacher. Changes `feedback`, or the `marks` of a manual grade. Test marks are changed answer by answer with `PUT /api/attempts/:id/marks` (`409 MARK_THE_ANSWERS`).

### `GET /api/me/grades`

Student. Released results, newest first: the best released attempt of each test, released assignment marks and released manual marks.

```json
{ "data": [{ "id": 9, "kind": "test", "title": "Algebra quiz 1", "assessmentId": 7, "attemptId": 4, "assignmentId": null, "class": { "id": 3, "name": "Form 4 Mathematics", "code": "DIA-F4-MATH" }, "marks": 4.5, "maxMarks": 5, "percent": 90, "feedback": "Good work.", "releasedAt": "..." }] }
```

### `GET /api/students/:studentId/results`

The same list for one student: verified parents of that student, their teachers and campus administrators.

## Resources

Educational resources (Design Spec 3.2.4; REQ-37 to REQ-49).
The class teacher manages them; enrolled students see published ones.

### Resource object

```json
{
  "data": {
    "id": 1,
    "classId": 3,
    "title": "Solving linear equations: notes",
    "description": "Worked examples from Monday",
    "kind": "file",
    "url": null,
    "fileName": "linear-equations-notes.pdf",
    "fileSize": 38211,
    "categoryId": 2,
    "week": 1,
    "published": true,
    "version": 1,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

### Uploads

- Accepted files: PDF, DOCX, PPTX, JPG and PNG. The extension and the file's first bytes must both match, so a renamed program is refused (`400 UNSUPPORTED_FILE`).
- The size limit is the `uploadMaxSizeMb` setting (50 MB by default, `413 FILE_TOO_LARGE`).
- Files are stored under random names in the upload folder (`UPLOAD_DIR`, default `backend/uploads`) and only served through the download endpoints.

### `GET /api/classes/:classId/resources`

Class teacher, campus administrators and enrolled students. Students see published resources only.
Query: `q` (title, description or file name) and `categoryId`. Ordered by week, then newest first.

### `POST /api/classes/:classId/resources`

Class teacher. `multipart/form-data` with `title`, `kind` (`file` or `link`), optional `description`, `categoryId`, `week` (1 to 52), `published` (`true`/`false`), and either a `file` or a `url` that starts with `http://` or `https://`.

### `PATCH /api/resources/:id`

Class teacher. JSON with any of `title`, `description`, `categoryId` (or `null`), `week`, `published` and `url` (links only).

### `DELETE /api/resources/:id`

Class teacher. Hides the resource from everyone (`204`); the record and file are kept.

### `PUT /api/resources/:id/file`

Class teacher. Replaces the file of a file resource (`multipart` field `file`); `version` goes up by one.

### `GET /api/resources/:id/download`

The class teacher, campus administrators and enrolled students (published files only). Sends the file under its original name. A student's download is recorded as platform usage, never as proof of learning (REQ-130).

### Categories

| Endpoint | Who | Notes |
| --- | --- | --- |
| `GET /api/classes/:classId/categories` | Teacher, administrators, enrolled students | By name |
| `POST /api/classes/:classId/categories` | Class teacher | `{ "name" }`; names are unique per class regardless of case (`400 DUPLICATE_CATEGORY`) |
| `PATCH /api/classes/:classId/categories/:id` | Class teacher | `{ "name" }` |
| `DELETE /api/classes/:classId/categories/:id` | Class teacher | `204`; its resources become uncategorised |

## Assignments

Assignments and submissions (Design Spec 3.2.6; REQ-68 to REQ-76).
Paths and shapes match the frontend contract in `frontend/src/lib/contracts/assignments.ts`.

### Assignment object

```json
{
  "data": {
    "id": 1,
    "classId": 3,
    "title": "Problem set 1",
    "instructions": "Answer questions 1 to 10 on page 42.",
    "dueAt": "2026-12-05T19:48:00.000Z",
    "maxMarks": 20,
    "allowLate": true,
    "allowResubmission": true,
    "status": "published",
    "createdAt": "..."
  }
}
```

### Submission object

```json
{ "id": 1, "assignmentId": 1, "studentId": 13, "studentName": "Kezia Franklin", "fileName": "problem-set-1.pdf", "fileSize": 52100, "submittedAt": "...", "late": false, "version": 1, "marks": 17, "feedback": "Show your working.", "released": true }
```

Students see `marks` and `feedback` only once released. Statuses (submitted, late, missing) are worked out from `dueAt` and `submittedAt` when shown.

### Endpoints

| Endpoint | Who | Notes |
| --- | --- | --- |
| `GET /api/classes/:classId/assignments` | Teacher, administrators, enrolled students | Students see published ones only |
| `POST /api/classes/:classId/assignments` | Class teacher | JSON: `title`, `instructions`, `dueAt`, `maxMarks`, `allowLate`, `allowResubmission`, `status` (`draft` or `published`) |
| `PATCH /api/classes/:classId/assignments` | Class teacher | JSON `{ "id", ...fields }`. Cannot go back to draft once work is handed in (`409 HAS_SUBMISSIONS`) |
| `POST /api/assignments/:id/submissions` | Enrolled student | `multipart` field `file`, same rules as resources. `409 LATE_NOT_ALLOWED`, `409 ALREADY_SUBMITTED`, `409 ALREADY_MARKED`. A resubmission adds a new version |
| `GET /api/assignments/:id/submissions` | Class teacher (every student's latest version), student (own only) | |
| `GET /api/submissions/:id/download` | The student who submitted it, class teacher, campus administrators | |
| `PUT /api/submissions/:id/grade` | Class teacher | `{ "marks", "feedback" }`, saved unreleased; changes are recorded |
| `POST /api/assignments/:id/grades/release` | Class teacher | `{ "released": 1 }` |

Released assignment marks appear in the gradebook and in `GET /api/me/grades`.

## Academic reports

SRS F15 (REQ-100 to REQ-107).
A report lists, for each student and class in the filter, every test, assignment and class mark from the gradebook, with a score per class and overall.
Only released marks are **final** and count towards the scores.
Teachers and administrators also see work that is `not_final` (marked but not released, or still being marked) and `missing` (nothing handed in by the deadline); students and parents only ever see released marks.

| Who | May report on |
| --- | --- |
| Student | Themselves (no filter needed) |
| Parent | A verified child (`studentId` required) |
| Teacher | Students in the classes they teach |
| Administrator | Students on their campuses |

### `POST /api/reports/preview`

Body (all optional; administrators must give `studentId`, `classId` or `campusId`, while a teacher with no filter gets every class they teach): `{ "studentId", "classId", "campusId", "academicPeriod" }`.

```json
{
  "data": {
    "generatedAt": "...",
    "generatedBy": "Shondell Williams",
    "includesUnreleased": true,
    "incomplete": true,
    "students": [
      {
        "student": { "id": 14, "name": "Marcus Griffith", "userCode": "DIA-STU-26-0002", "campus": "Diamond" },
        "classes": [
          {
            "class": { "id": 3, "code": "DIA-F4-MATH", "name": "Form 4 Mathematics", "subject": "Mathematics", "academicPeriod": "2026-2027 Term 1", "teacher": "Shondell Williams" },
            "items": [{ "kind": "test", "title": "Algebra quiz 1", "maxMarks": 5, "status": "not_final", "marks": null, "percent": null, "note": "Still being marked" }],
            "summary": { "percent": null, "final": 0, "notFinal": 1, "missing": 0 }
          }
        ],
        "overall": { "percent": null, "final": 0, "notFinal": 1, "missing": 0 }
      }
    ]
  }
}
```

A report covers at most 200 students (`400 REPORT_TOO_LARGE`). No matching students answers `400 NOTHING_TO_REPORT`.

### `POST /api/reports/pdf`

The same body; answers `application/pdf` as a download (`report-<user id>.pdf`), one student per page, with a note when work is not final.

## Announcements and notifications

SRS F17 (REQ-115 to REQ-122).

### Announcement object

```json
{
  "id": 1,
  "title": "Quiz moved to Monday",
  "body": "The algebra quiz is now on Monday 7 December.",
  "audience": "class",
  "class": { "id": 3, "name": "Form 4 Mathematics", "code": "DIA-F4-MATH" },
  "campus": null,
  "roles": null,
  "status": "published",
  "author": { "id": 5, "name": "Shondell Williams" },
  "publishedAt": "...",
  "updatedAt": "...",
  "read": false
}
```

| `audience` | Who posts | Who sees it |
| --- | --- | --- |
| `class` | The class teacher; administrators of its campus | Students actively enrolled in the class; its teacher; administrators of its campus |
| `campus` | Administrators of that campus | The chosen `roles` on that campus (parents: their own campus or a verified child's) |
| `academy` | Academy-wide administrators | The chosen `roles` on every campus |

| Endpoint | Who | Notes |
| --- | --- | --- |
| `GET /api/announcements` | Everyone | Published announcements for the caller, newest first, each with `read` |
| `GET /api/announcements/managed` | Teachers, administrators | What they posted (and, for administrators, their campuses'), archived ones included |
| `POST /api/announcements` | Teachers, administrators | `{ "title", "body", "audience", "classId" \| "campusId", "roles" }`. Teachers may only post to classes they teach (`403 FORBIDDEN` for campus or academy) |
| `PATCH /api/announcements/:id` | The author, or an administrator of its campus | Any of `title`, `body`, `status` (`published` or `archived`) |
| `DELETE /api/announcements/:id` | The author, or an administrator of its campus | `204`; hidden from everyone, the record is kept |
| `POST /api/announcements/:id/read` | Everyone who can see it | `204`; marks it read for the caller (REQ-122) |

### Notifications

`GET /api/me/notifications` (everyone):

```json
{
  "data": {
    "unread": 1,
    "reminders": [{ "id": "assignment-4", "kind": "assignment_due", "title": "Essay is due soon (Form 4 English A)", "link": "/classes/4?tab=assignments", "dueAt": "..." }],
    "items": [{ "id": "12", "kind": "results_released", "title": "Results released: Algebra quiz 1", "link": "/attempts/3", "createdAt": "...", "read": false }]
  }
}
```

- `items` are stored when something happens: a resource is published in one of the student's classes (`resource_published`), or results are released (`results_released`, to the student and their verified parents).
- `reminders` (students only) are tests closing and assignments due in the next two days that the student has not finished. They are worked out each time and do not count as unread.

`POST /api/me/notifications/read` with `{ "ids": [12] }` marks those read, or with `{}` marks all read (`204`).
