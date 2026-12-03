# Prototype Completion Task List

Written **Wednesday 2 December 2026**. It lists what is still needed to finish the functional prototype as the Project Charter, Project Plan and SRS define it.
Sources: `Project Charter.docx`, `CSE4103 - Applied Project - Group 7 - Project Plan.md`, `CSE4103 - Applied Project - Group 7 - SRS.md`, `api-reference.md`, and the repository at commit `80a9eeb` (1 Dec 2026).

Tick a box (`[x]`) when a task is done.

**Status on 2 December 2026:** sections 1 to 5 and 7.1 to 7.2 are built and tested on the branch `feature/complete-prototype` (247 backend tests, 60 frontend tests), and so are reports (F15) and announcements and notifications (F17), so every SRS feature is built. The testing documents are written: [test plan and deployment strategy](test-plan-and-deployment-strategy.md) (M5), [test cases](test-cases.md), [defect log](defect-log.md), [test report](test-report.md) (draft), [user guide](user-guide.md), [known limitations](known-limitations.md) and the [acceptance record](acceptance-record.md) to sign. What is left: the team runs the manual test cases (7.3) and fills in the test report (8.5), the client review (8.4), the final report and presentation (8.8), and the signatures (8.9).

## Definition of done

The Charter's success criteria and the Plan's acceptance evidence set the bar:

| Criterion | Target | 1 Dec | 2 Dec |
| --- | --- | --- | --- |
| Core modules: user management, role-based access, resources, assessments, grading/feedback | 5 | 2 done (user management, role-based access). Assessments partly done. | All 5 built and tested |
| User roles demonstrated: student, teacher, administrator, parent/guardian | 4 | 4 have screens. Most student, teacher and parent data is demo data. | All 4 work on real data |
| Academic-integrity controls, each with test cases | At least 4 | 0 enforced (time limit, attempt limit and open/close dates are saved but not enforced) | 4 enforced on the server, 14 test cases (`npm run test:integrity`) |
| Core functional requirements passing in testing | At least 90% | About REQ-1 to 36 and part of 50 to 57 | All 148 requirements built; 140 (95%) with passing automated tests. Needs the test report (8.5) |
| Critical defects closed before the final demo | 100% | No defect log yet | No defect log yet (8.2) |
| Handover: source, setup, guides, known limitations, presentation, acceptance record | All | Source and setup only | Source, setup, API and database docs, demo script; guides, limitations and acceptance record still to do |

## Key dates

| Date | Milestone |
| --- | --- |
| **Fri 4 Dec** | **M5: Test Plan and Deployment Strategy** (WBS 5.4). Improvements in progress (WBS 6.2). |
| 7 to 10 Dec | Final verification (6.3), deliverable review and demo rehearsal (8.2) |
| **Fri 11 Dec** | **M6: Final presentation and submission** (8.3) |

---

## 1. Resources backend: SRS F7, F8 (REQ-37 to 49)

Owner: Clarence Lucius. Files: `backend/src/modules/resources/`. Frontend: `frontend/src/features/resources/` (built, uses demo data).

- [x] 1.1 Migration: `resources` (class, category, title, description, type file/link, file path, MIME type, size, URL, published flag, uploader, timestamps) and `resource_categories` (class, name).
- [x] 1.2 File storage on disk (configurable folder) with a safe stored file name.
- [x] 1.3 `GET /api/classes/:classId/resources`: list, with search and filter by title, subject and category (REQ-47, 48). Students see only published resources.
- [x] 1.4 `POST /api/classes/:classId/resources`: upload a file or share a link, such as YouTube (REQ-37, 39, 43).
- [x] 1.5 File checks: PDF, DOCX, PPTX, JPG and PNG only, **50 MB** maximum, rejected otherwise (REQ-38, 42).
- [x] 1.6 `PATCH /api/resources/:id` (title, description, category, publish) and `DELETE /api/resources/:id` (REQ-40, 49).
- [x] 1.7 `PUT /api/resources/:id/file`: replace the file (REQ-40).
- [x] 1.8 `GET /api/resources/:id/download`: enrolled students and the class teacher only (REQ-36, 41). Record a resource-access activity event (REQ-123).
- [x] 1.9 Category endpoints: list, create, rename, delete (REQ-45, 46).
- [x] 1.10 Access rules: teachers only for their own classes (REQ-16), students only for active enrolments (REQ-36).
- [x] 1.11 Unit and integration tests.
- [x] 1.12 Check that the resources screens drop the "Demo data" notice.

## 2. Assignments backend: SRS F11 (REQ-68 to 76)

Owner: Clarence Lucius. Files: `backend/src/modules/resources/` (assignment routes). Frontend: `frontend/src/features/assignments/` (built, uses demo data).

- [x] 2.1 Migration: `assignments` (class, title, instructions, optional attachment, due date, maximum marks, allow late, allow resubmission, published flag) and `assignment_submissions` (assignment, student, file, submitted at, late flag, version).
- [x] 2.2 `GET` and `POST /api/classes/:classId/assignments`, and editing (REQ-68, 69).
- [x] 2.3 Students can view and download published instructions (REQ-70).
- [x] 2.4 `POST /api/assignments/:id/submissions`: upload a submission. Record date, time, student and assignment (REQ-71, 72). Apply the late and resubmission settings (REQ-75).
- [x] 2.5 `GET /api/assignments/:id/submissions`: statuses **submitted, missing, late** (REQ-73). Teacher sees the class; a student sees only their own (REQ-76).
- [x] 2.6 `GET /api/submissions/:id/download`: the teacher, or the student who submitted it (REQ-74, 76).
- [x] 2.7 Unit and integration tests.
- [x] 2.8 Check that the assignment screens drop the "Demo data" notice.

## 3. Students taking online tests: SRS F10, REQ-56 to 67

Owner: Morando Edwards. Files: `backend/src/modules/assessments/`. **No frontend screen exists yet.**

- [x] 3.1 Migration: `assessment_attempts` (assessment, student, attempt number, started at, deadline, submitted at, status, question order), `attempt_responses` (attempt, question, answer, saved at, marks awarded) and `assessment_exceptions` (assessment, student, new window, granted by).
- [x] 3.2 `POST /api/assessments/:id/attempts`: start an attempt. Refuse outside the open window unless an exception exists (REQ-56), and refuse once the attempt limit is used (REQ-66). Copy the questions onto the attempt so later edits do not change it (REQ-57).
- [x] 3.3 `PATCH /api/attempts/:id/responses`: save answers (REQ-61). Refuse after submission or after the deadline (REQ-65).
- [x] 3.4 `POST /api/attempts/:id/submit`: final submission (REQ-63, 67).
- [x] 3.5 Auto-close: an attempt whose time has run out is treated as submitted with its last saved answers (REQ-64).
- [x] 3.6 `POST /api/assessments/:id/exceptions`: teacher grants an individual student a different window.
- [x] 3.7 `GET /api/assessments/:id/results`: teacher sees all attempts; a student sees their own published result.
- [x] 3.8 **Frontend: test-taking screen** with a countdown timer (REQ-60), autosave, a review page (REQ-62), a "confirm submit" step (REQ-63) and a success or failure message (REQ-67).
- [x] 3.9 Unit and integration tests.

## 4. Academic-integrity controls (at least 4, each with test cases)

Owner: Morando Edwards. Named in the Charter's risk table.

- [x] 4.1 **Time limit** enforced on the server (depends on 3.2 to 3.5).
- [x] 4.2 **Attempt limit** enforced on the server (3.2).
- [x] 4.3 **Controlled testing period**: open and close dates, plus exceptions (3.2, 3.6).
- [x] 4.4 **Question randomisation**: add a `shuffleQuestions` setting to the test schemas and store a shuffled order for each attempt. *Not started; there is no setting yet.*
- [x] 4.5 **Activity records**: record attempt started, answers saved, submitted and auto-closed (F18, REQ-123, 124).
- [x] 4.6 Write at least one test case per control and add them to the test-case document (8.1).

## 5. Grading, gradebook and published results: SRS F12 to F14 (REQ-77 to 99)

Owner: Morando Edwards. Files: `backend/src/modules/assessments/` (grading routes). Frontend: grade screens are built and use demo data.

- [x] 5.1 Migration: `grades` (student, class, source test or assignment, marks, maximum marks, feedback, status draft/published, graded by) and `grade_history` (old value, new value, user, time).
- [x] 5.2 Automatic marking of multiple-choice and true/false on submit (REQ-77 to 79). Short answers are marked "needs grading" and left out of the total until marked (REQ-80).
- [x] 5.3 `GET /api/grading/queue`: answers and submissions waiting for marks (REQ-133).
- [x] 5.4 `PUT` and `PATCH /api/grades/:id`: enter or change marks and feedback, save as a draft, check the range (REQ-84 to 88). Each change goes into `grade_history` and the audit log (REQ-83, 91, 97, 141).
- [x] 5.5 `POST /api/grades/publish`: release grades (REQ-89). Students and parents see only published grades (REQ-90). Answer keys stay hidden until release (REQ-82).
- [x] 5.6 `GET /api/classes/:classId/gradebook`: percentages, with **missing** and **ungraded** shown separately rather than as zero (REQ-92 to 96, 99).
- [x] 5.7 `POST /api/classes/:classId/grades/manual`: marks for work done outside the platform (REQ-94).
- [x] 5.8 `GET /api/me/grades` and the parent view of linked children's published grades and feedback (REQ-110, 112).
- [x] 5.9 Unit and integration tests.
- [x] 5.10 Check that the grade screens drop the "Demo data" notice.

## 6. SRS features outside the Charter's five modules

The group must decide for each one: **build** it, or **record it as a known limitation** in the final report.

| # | Feature | SRS | State | Decision |
| --- | --- | --- | --- | --- |
| 6.1 | Report preview and PDF download | F15, REQ-100 to 107 | Built on 2 Dec: Reports page, student and parent reports, PDF | Built |
| 6.2 | Announcements and notifications | F17, REQ-115 to 122 | Built on 2 Dec: Announcements page, dashboard panels, notification bell | Built |
| 6.3 | Participation view (completed, attempted, not attempted) | F18, REQ-125 to 130 | Built: each test's Results tab, and the activity record | Built |
| 6.4 | Dashboards with real figures (upcoming tests, marking to do, published results) | F19, REQ-131 to 138 | Built from real data: Coming up, To mark, Recent tests, campus totals | Built |

## 7. Frontend integration

Owners: Clarence Lucius, Andrea, Ameera.

- [x] 7.1 As each endpoint is merged, check its screen against the real backend.
- [x] 7.2 Before the final demo, **no core screen shows the "Demo data" notice**.
- [ ] 7.3 Walk through the whole flow for each of the four roles using `frontend/DEMO_ACCOUNTS.md`.

## 8. Testing and documentation

Owners: whole team. Anyootookeeuh Ward leads workflow testing and bug reporting.

- [x] 8.1 Test-case document mapping each test to REQ numbers (WBS 5.1, **overdue**).
- [x] 8.2 Defect log (WBS 5.3, **overdue**).
- [x] 8.3 **M5 Test Plan and Deployment Strategy, due 4 Dec.**
- [ ] 8.4 Stakeholder prototype review with Camille's Academy, with feedback recorded (WBS 6.1, due 27 Nov, not recorded).
- [ ] 8.5 Test report: at least 90% of core requirements pass, all critical defects closed (7 to 10 Dec).
- [x] 8.6 User guides for each role.
- [x] 8.7 Known-limitations list, including whatever section 6 leaves out.
- [ ] 8.8 Final report (WBS 7.4), presentation and demo materials (8.1), rehearsal (8.2).
- [ ] 8.9 Acceptance record signed by the client, supervisor and project manager.

---

## Suggested schedule

| Window | Work |
| --- | --- |
| 2 to 4 Dec | Sections 3 and 4 (taking tests, integrity controls) and section 1 (resources) in parallel. Write M5 (8.3), test cases (8.1) and the defect log (8.2). |
| 4 to 7 Dec | Sections 2 and 5 (assignments, grading). Section 7 integration. Decide section 6. |
| 7 to 10 Dec | Test report (8.5), guides and limitations (8.6, 8.7), final report, rehearsal. |
| 11 Dec | Presentation and submission. |

**Minimum to meet the Charter:** sections 1 to 5, 7 and 8. Section 6 can be scoped out if it is recorded as a known limitation.
