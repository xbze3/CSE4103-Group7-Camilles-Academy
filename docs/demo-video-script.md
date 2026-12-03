# Demo Video Script

How to record the final demonstration video for M6 (11 Dec 2026).
The video has to show the Charter's acceptance evidence: **five core modules, four user roles, at least four integrity controls with test cases**, and the core requirements working.

Each scene says who to sign in as, what to do, one line to say, and what it proves.
The **Status** column says whether the scene can be recorded today or needs a step from [`prototype-completion-tasks.md`](prototype-completion-tasks.md) first.

Target length: **12 to 14 minutes.** Record scene by scene and join the clips; it is much easier than one long take.

---

## Before you record

- **Fresh data.** In `backend/`, run `npm run seed`. Every demo account then uses the password `Demo#2026` (see [`frontend/DEMO_ACCOUNTS.md`](../frontend/DEMO_ACCOUNTS.md)). Seed again before each full take, because tests and attempts you create stay in the database.
- **Clean browser.** Use a Chrome profile with no extensions. Grammarly and similar extensions edit the page and make Next.js show a red "1 Issue" badge in the corner, which looks like a bug on video.
- **Two windows for two people.** Use a normal window for the teacher and an incognito window for the student (or two Chrome profiles), so you can switch without signing out.
- **Screen.** 1920 x 1080, browser zoom 110 to 125 percent so text is readable. Turn off notifications.
- **A short test for the timer scene.** Create a test with a **2-minute** time limit before recording, so you can show time running out without waiting 20 minutes.
- **Tools.** OBS Studio (free) records the screen and microphone. Record the voice-over separately if the room is noisy.

---

## Scene list

| # | Scene | Length | Status |
| --- | --- | --- | --- |
| 1 | Introduction | 0:30 | Ready |
| 2 | Signing in and roles | 1:00 | Ready |
| 3 | Administrator: users, campuses, classes, enrolment | 2:00 | Ready |
| 4 | Administrator: campus isolation | 0:30 | Ready |
| 5 | Teacher: resources | 1:00 | After step 5 (resources backend) |
| 6 | Teacher: building and publishing a test | 1:30 | Ready |
| 7 | Student: taking a test | 1:30 | Ready |
| 8 | The four integrity controls | 2:00 | Ready |
| 9 | Assignments: set, submit, mark | 1:00 | After step 6 (assignments backend) |
| 10 | Grading, gradebook and releasing results | 1:30 | Ready |
| 11 | Parent / guardian view | 0:45 | Ready |
| 12 | Audit log and settings | 0:45 | Ready |
| 12a | Reports and announcements | 1:00 | Ready |
| 13 | Testing evidence | 0:45 | Ready |
| 14 | Wrap-up and limitations | 0:30 | Ready |

---

## 1. Introduction

- **Show:** a title slide (project name, Group 7, CSE4103), then the login page.
- **Say:** "Camille's Academy runs four campuses. This platform brings learning resources, online tests, grading and parent reporting into one place, with different access for each role."
- **Proves:** context for the marker.

## 2. Signing in and roles

- **Who:** any account.
- **Show:** sign in with a wrong password first (a clear error that does not say whether the email exists). Then sign in as `principal@camilles.test` and land on the administrator dashboard. Sign out.
- **Say:** "Every role lands on its own dashboard. Failed sign-ins are logged."
- **Proves:** login, error handling, role-based dashboards (REQ-7 to 13); user roles criterion.

## 3. Administrator: users, campuses, classes, enrolment

- **Who:** `principal@camilles.test` (academy-wide administrator).
- **Show:**
  1. **Users:** create a student; point out the generated user ID (for example `DIA-STU-26-0005`). Deactivate and reactivate an account.
  2. **Campuses:** the four campuses and their counts.
  3. **Subject Classes:** create a class and assign a teacher.
  4. **Enrollments:** enrol the new student; try to enrol them twice and show it is refused.
  5. **Guardian Links:** link a parent to a student (links must be verified by an administrator).
- **Say:** "Administrators manage accounts, classes and enrolment. Records are deactivated, never deleted, so history is kept."
- **Proves:** user management and role-based access modules; REQ-1 to 6, 20 to 36, 109, 114.

## 4. Administrator: campus isolation

- **Who:** `admin.crane@camilles.test` (Crane only).
- **Show:** the Users, Subject Classes and Enrollments lists contain only Crane records, while the academy-wide administrator in scene 3 saw all four campuses.
- **Say:** "A campus administrator only sees their own campus. The server enforces this on every request, not just the menus."
- **Proves:** REQ-23; data security.

## 5. Teacher: resources

**Status: after step 5.** Until then this screen shows a yellow "Demo data" notice; do not record it with that notice showing.

- **Who:** `shondell.williams@camilles.test`, class Form 4 Mathematics, Resources tab.
- **Show:** create a category ("Week 1"), upload a PDF into it, share a YouTube link, publish. Try a `.exe` or a file over 50 MB and show it is refused.
- **Switch to:** `kezia.franklin@camilles.test`, open the same class, search for the PDF and download it.
- **Proves:** resources module; REQ-37 to 49.

## 6. Teacher: building and publishing a test

- **Who:** `shondell.williams@camilles.test`, Form 4 Mathematics, Assessments tab, **New test**.
- **Show:** add one multiple-choice, one true/false and one short-answer question with marks. Set a time limit, **2 attempts**, opening and closing dates, and tick **Shuffle questions**. Save as draft, then publish. Mention that questions lock once the test opens.
- **Say:** "Teachers build tests with three question types, a time limit, an attempt limit and a testing window."
- **Proves:** assessments module; REQ-50 to 57.

## 7. Student: taking a test

This is the centrepiece. Take it slowly.

- **Who:** `kezia.franklin@camilles.test`, **Assessments**.
- **Show:**
  1. The test card: open now, time limit, "Not attempted yet". Click **Start test** and read the rules in the dialog.
  2. Exam mode: no menu, only the test. Point out the timer and the numbered question tiles.
  3. Answer a question and point at **Saved** in the header. Refresh the page: the answer and the timer are still there.
  4. Answer the rest, open **Review and submit**, show the review list, then **Submit test** and confirm.
  5. The "Test submitted" screen and, back on the card, "1 of 2 attempts used".
- **Say:** "Answers save as the student goes, so a dropped connection loses nothing. Submitting needs a confirmation, and submitted answers cannot change."
- **Proves:** REQ-58 to 67.

## 8. The four integrity controls

Show each control quickly, then show the automated tests that check them (the Charter asks for test cases).

| Control | How to show it |
| --- | --- |
| **Time limit** | Start the 2-minute test. The timer turns amber at 5 minutes (it starts amber here) and red in the last minute. Let it run out: the page says "Time is up" and submits the saved answers on its own. |
| **Attempt limit** | Use the second attempt, then show the card no longer offers a new one. |
| **Testing window** | Show an upcoming test: the card has no Start button until it opens. Then, as the teacher, open the test's **Results** tab, click **Exception** next to one student and give them an earlier opening date: only that student can now start. |
| **Question shuffling** | Open the same test as two students side by side (`kezia.franklin` and `marcus.griffith`). The questions and the multiple-choice options are in a different order. |

- **Then show:** a terminal in `backend/` running `npm run test:integrity`. It runs only the integrity-control test cases and ends with the four groups passing.
- **Say:** "All four controls are enforced on the server, not only in the page, and each has automated test cases."
- **Proves:** integrity controls criterion (at least 4, with test cases).

## 9. Assignments: set, submit, mark

**Status: after step 6.**

- **Teacher:** create an assignment with a due date and maximum marks; allow late work.
- **Student:** upload a PDF; the status shows **Submitted** (or **Late** after the due date).
- **Teacher:** open the submissions list (submitted, late, missing), download the file, enter marks and feedback, release the marks.
- **Proves:** REQ-68 to 76, 84 to 89.

## 10. Grading, gradebook and releasing results

- **Who:** teacher.
- **Show:** the dashboard's **To mark** list. Open a student's attempt: multiple-choice and true/false are already marked, each answer sits beside the correct one. Mark the short answer, add a comment and feedback on the whole test, save. On the test's **Results** tab, **Release results**. Then the class **Gradebook** tab: released marks in bold, "Not yet", "Missing" and "Mark" shown apart from zero, and **Add a mark** for class work.
- **Switch to:** the student's **My Grades**: the mark and feedback appear only after release.
- **Proves:** grading/feedback module; REQ-77 to 99.

## 11. Parent / guardian view

- **Who:** `winston.franklin@camilles.test`.
- **Show:** the dashboard with Kezia, her released results and teacher feedback. Change the address to another student's ID and get "Not found".
- **Say:** "Parents only see their own verified children, and only results the teacher has released."
- **Proves:** parent role; REQ-108 to 113.

## 12. Audit log and settings

- **Who:** `principal@camilles.test`.
- **Show:** **Audit Logs**, filtered to today: the failed sign-in from scene 2, the user created in scene 3, the test published in scene 6. Also a grade change (correct an automatic mark in scene 10) with the old and new mark. Then **Settings**: session timeout, maximum upload size, default attempt limit.
- **Proves:** REQ-139 to 148.

## 12a. Reports and announcements

- **Teacher:** Reports, choose Form 4 Mathematics, Generate report. Point out "Not final" on unreleased work, then Download PDF and open it. Then Announcements: post "Quiz moved to Monday" to the class.
- **Student:** the dashboard shows the announcement marked New; open it. Open the bell: the released result and the new resource are there.
- **Proves:** REQ-100 to 107 (reports) and REQ-115 to 122 (announcements and notifications).

## 13. Testing evidence

- **Show:** a terminal running `npm test` in `backend/` (about 200 tests) and `npm test` in `frontend/`, ending in all passing. Speed this clip up in editing.
- **Say:** "The backend is tested against a real MySQL database, including a permission check of every endpoint for every role."
- **Proves:** test report criterion (at least 90 percent of core requirements pass).

## 14. Wrap-up and limitations

- **Show:** a closing slide.
- **Say:** what was delivered against the Charter (every SRS feature is built) and the known limitations, such as no remote proctoring and notifications only inside the platform.
- **Proves:** handover and honest scope.

---

## Acceptance checklist

Tick these off against the finished video.

- [ ] Five core modules shown: user management (3), role-based access (2, 4), resources (5), assessments (6, 7), grading/feedback (9, 10)
- [ ] Four roles shown: administrator (3, 4, 12), teacher (5, 6, 9, 10), student (7, 8), parent (11)
- [ ] Four integrity controls shown, plus their test cases (8)
- [ ] Test results shown (13)
- [ ] No "Demo data" notice and no red "1 Issue" badge visible in any clip
