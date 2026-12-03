# Test Cases

WBS 5.1. Each SRS feature is mapped to the automated tests that check it, followed by the manual cases run in the browser.
See the [test plan](test-plan-and-deployment-strategy.md) for how and when they are run.

## Running the automated tests

```bash
cd backend
npm test                 # all 247 backend tests (unit + integration against MySQL)
npm run test:integrity   # only the 14 integrity-control cases
cd ../frontend
npm test                 # 60 frontend tests
```

Integration test names carry the requirement numbers they check, for example `integrity control 3: time limit (REQ-60, REQ-64)`.

## Automated tests by feature

| Feature | Requirements | Automated tests (file: group) |
| --- | --- | --- |
| F1 Accounts | REQ-1 to 6 | `users.test.js`: creating accounts, listing, updating and deactivating, password resets. `password-and-codes.test.js` |
| F2 Login and sessions | REQ-7 to 13 | `auth.test.js`: login, sessions, password changes, request hardening. `login-rate-limit.test.js` |
| F3 Roles and permissions | REQ-14 to 19 | `permissions.test.js`: every endpoint as every role. `access.test.js`. `guardians-scope.test.js`. `campus-isolation.test.js` |
| F4 Campuses | REQ-20 to 24 | `admin.test.js`: campuses. `campus-isolation.test.js` |
| F5 Classes | REQ-25 to 30 | `classes-enrollments.test.js`: subject classes, my classes and rosters |
| F6 Enrolment | REQ-31 to 36 | `classes-enrollments.test.js`: enrolment. `resources.test.js`: students outside the class |
| F7 Resource upload | REQ-37 to 43 | `resources.test.js`: uploading and sharing, what students see |
| F8 Resource organisation | REQ-44 to 49 | `resources.test.js`: categories, editing, replacing and removing |
| F9 Test creation | REQ-50 to 57 | `assessments.test.js`. `assessment-rules.test.js` |
| F10 Taking tests | REQ-58 to 67 | `attempts.test.js`: starting, saving, reviewing and submitting. `attempt-rules.test.js`. Frontend `attempt.test.ts` (timer) |
| F11 Assignments | REQ-68 to 76 | `assignments.test.js`. Frontend `contracts/assignments.test.ts` |
| F12 Automatic marking | REQ-77 to 83 | `grading.test.js`: automatic marking, marking and releasing. `grading-rules.test.js` |
| F13 Manual marking | REQ-84 to 91 | `grading.test.js`: marking and releasing. `assignments.test.js`: marking and releasing |
| F14 Gradebook | REQ-92 to 99 | `grading.test.js`: gradebook. `grading-rules.test.js`: gradebook cells. `assignments.test.js`: missing work |
| F15 Academic reports | REQ-100 to 107 | `reports-and-announcements.test.js`: academic reports (not final versus final, access, filters, PDF) |
| F16 Parent portal | REQ-108 to 114 | `grading.test.js`: parents see their own child only. `guardians-scope.test.js`. `assignments.test.js` |
| F17 Announcements and notifications | REQ-115 to 122 | `reports-and-announcements.test.js`: announcements, notifications. Frontend `nav.test.ts` |
| F18 Participation | REQ-123 to 130 | `attempts.test.js`: participation results, activity events. `resources.test.js`: download recorded as platform usage |
| F20 Administration and audit | REQ-139 to 148 | `admin.test.js`: settings, activity summary, audit log (including append-only triggers) |

### The four integrity controls

| Control | Test cases (`attempts.test.js` and `attempt-rules.test.js`) |
| --- | --- |
| 1. Controlled testing period | Cannot start before opening; cannot start after closing; cannot start once the teacher closes the test; an exception lets one student start outside the window; exceptions only for enrolled students, from the class teacher |
| 2. Attempt limit | Cannot start more attempts than allowed; extra attempts from an exception are honoured; four parallel start requests create one attempt |
| 3. Time limit | Deadline capped by the closing date; answers refused after the deadline and the attempt submitted with what was saved; an expired attempt is closed when next touched; closing a test submits attempts in progress |
| 4. Question shuffling | With shuffling, attempts get different orders that stay fixed on reload; without it, the teacher's order is kept; every shuffled order holds each question once |

## Manual system test cases

Run with a freshly seeded database (`npm run seed`) and the accounts in `frontend/DEMO_ACCOUNTS.md` (password `Demo#2026`).
"Developer pass" means it was run once during development on 2 December; a tester still needs to run it.

| ID | Role | Steps | Expected | Status |
| --- | --- | --- | --- | --- |
| MT-01 | Any | Log in with a wrong password, then with the right one | Clear error that does not say whether the email exists; then the role's dashboard | Not run |
| MT-02 | Student (Kezia) | Assessments, start "Algebra quiz 1", answer, reload the page, review, submit | Timer runs; "Saved" appears; answers survive the reload; confirmation before submitting; "Test submitted" | Developer pass |
| MT-03 | Student | Start a test with a 2-minute limit and wait | Timer turns amber, then red in the last minute; "Time is up"; saved answers submitted automatically | Developer pass |
| MT-04 | Student | Use every allowed attempt | The card shows "2 of 2 attempts used" and no Start button | Developer pass |
| MT-05 | Teacher, student | Teacher uploads a PDF and adds a YouTube link (published); student opens the class Resources tab and downloads the PDF | Both appear for the student; the file downloads under its original name | Teacher side developer pass; student download not run |
| MT-06 | Teacher | Try to upload a `.exe`, and a file over 50 MB | Both refused with a clear message | Not run |
| MT-07 | Teacher, student | Teacher sets an assignment; student uploads work from the Assignments tab | Student sees "Submitted"; teacher sees the file | Not run (work was handed in through the API) |
| MT-08 | Teacher | Mark the submission, then release marks | Draft marks, then "Released"; gradebook shows the mark | Developer pass |
| MT-09 | Teacher | Build a test with three question types, 2 attempts and "Shuffle questions", then publish | Published and open; question order differs between two students | Developer pass |
| MT-10 | Teacher | From "To mark", mark a short answer, add feedback, save; then Release results on the test's Results tab | Total appears; "Marked, not released", then released | Developer pass |
| MT-11 | Student | Open the released test from My Grades | Score, marks per question, correct answers and comments | Developer pass |
| MT-12 | Teacher | On a test's Results tab, give one student an exception with an earlier opening date | Only that student can start early; an audit entry is written | Not run |
| MT-13 | Parent (Winston) | Open Kezia's results; then change the address to another student's id | Released results only; the other student shows "Not found" | Developer pass |
| MT-14 | Administrator (principal) | Create a student, enrol them, try to enrol them again | New user id issued; second enrolment refused | Not run |
| MT-15 | Campus administrator (Crane) | Browse users and classes | Only Crane records | Not run |
| MT-16 | Administrator | Audit Logs, filter by GRADE_CHANGED after correcting an automatic mark | The change with old and new marks | Not run |
| MT-17 | Student | Take a test at phone width (about 390 px) | Question tiles become a strip above the question; everything usable | Not run |
| MT-18 | Student | Take a test with the keyboard only | Every control reachable with Tab and visible focus | Not run |
| MT-19 | Teacher | Gradebook, Add a mark for class work, then Release the column | New column; bold once released | Not run |
| MT-20 | Teacher | Reports, choose the class, Generate report, then Download PDF | Preview lists each student; unreleased work marked "Not final"; the PDF opens with one student per page | Not run (PDF checked through the API) |
| MT-21 | Student, parent | My Grades (student) or the child's page (parent), Preview report, Download PDF | Released results only | Not run |
| MT-22 | Teacher, student | Teacher posts an announcement to the class; student opens it from the dashboard | Student sees it marked New; after opening, it is no longer New | Not run (checked through the API) |
| MT-23 | Administrator | Post to a campus for students and parents only | Students and parents of that campus see it; teachers and other campuses do not | Not run |
| MT-24 | Student | Teacher publishes a resource and releases results; student opens the bell | Two notifications; "Mark all read" clears the count | Not run |
