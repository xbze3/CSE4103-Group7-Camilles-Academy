# Defect Log

WBS 5.3. Every problem found in testing, with its severity (defined in the [test plan](test-plan-and-deployment-strategy.md#7-defect-management)) and status.
Add new defects at the bottom with the next number. A defect is closed only after someone other than the person who fixed it has re-tested it.

| Field | What to write |
| --- | --- |
| Steps | How to make it happen, from a freshly seeded database |
| Expected / Actual | What should happen, and what does |
| Fix | Commit or pull request that fixed it |
| Re-tested by | Name and date, once confirmed fixed |

## Open defects

None.

## Closed defects

Found during development and the developer walk-throughs on 2 December 2026 (DEF-09 to DEF-12 in the screen check of reports and announcements). Each still needs a re-test by a tester.

| ID | Severity | Area | Steps | Expected | Actual | Fix | Re-tested by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEF-01 | High | Demo data | Take a test, then run `npm run seed` and sign in again | A fresh demo school | Old attempts, grades and activity stayed behind and pointed at the newly seeded tests, so a student started with "attempt limit reached" | `d73e01c`: the seed empties the attempt, grade and activity tables | |
| DEF-02 | High | Uploads (REQ-38, 42) | Upload a 20 MB PDF through the website | Accepted (limit is 50 MB) | The frontend's proxy cut request bodies at 10 MB, so larger uploads failed | `f6b5f53`: proxy limit raised above the 100 MB maximum setting | |
| DEF-03 | Medium | Audit log (REQ-143) | Administrator, Audit Logs, open the event filter | Test and grade events can be filtered | Only the original 22 event types were listed | `41f760c` | |
| DEF-04 | Low | Class page | Open a class page | Tabs only | A small vertical scrollbar beside the tabs | `3647200` | |
| DEF-05 | Low | Admin dashboard | One active session | "1 session" | "1 sessions" | `3647200` | |
| DEF-06 | Low | Marking screen | Mark a one-mark question | "1 mark" | "1 marks" | `6e99222` | |
| DEF-07 | Low | Marking screen | Mark an attempt on a laptop-height screen | Room to read the answers | The bar at the bottom (with the feedback box) covered about a quarter of the screen | `6e99222`: feedback box moved into the page | |
| DEF-08 | Low | Assignment page | Open an assignment as the teacher | "Late work accepted, resubmission allowed." | "Late work accepted , Resubmission allowed" | `0da8e98` | |
| DEF-09 | High | Reports (REQ-100, 102) | Teacher, Reports, leave the class as "All my classes", Generate report | A report for every class the teacher teaches, as the page says | Refused with "Choose a student, a class or a campus" | Only administrators must narrow the filter; a teacher's scope is already their own classes | |
| DEF-10 | Low | Announcements (REQ-122) | Teacher posts an announcement, then opens their dashboard | Their own post is not new to them | Shown as "New" to its author | Authors count as having read their posts | |
| DEF-11 | Low | Announcements page (REQ-122) | Open the Announcements page with unread notices | Opening a notice marks it read | Notices were shown open but stayed "New" | Notices start closed everywhere; opening one marks it read | |
| DEF-12 | Low | Announcements page | Administrator opens Announcements | A heading that matches the list | "Posted by you" listed teachers' posts on their campuses too | Heading is "Manage announcements" for administrators; the list is full width for readers | |

Found while gathering information for the test plan on 5 December 2026 and fixed on 6 December 2026. Evidence: `test-evidence/2026-12-05/` (found) and `test-evidence/2026-12-06/` (re-test by the developer). Each still needs a re-test by a tester.

| ID | Severity | Area | Steps | Expected | Actual | Fix | Re-tested by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEF-13 | High | Login throttling (REQ-8), Docker setup | Start the Docker stack; send more than `LOGIN_RATE_LIMIT` failed logins through the website, each with a different made-up `X-Forwarded-For` header (`scripts/xff.mjs`) | Blocked with `429` once the limit is reached | All 60 attempts were checked; none was blocked. The website's proxy passed the made-up header on unchanged and the API trusted all of it (`TRUST_PROXY=true`) | The website adds the real client address last in `X-Forwarded-For` (`frontend/forward-client-address.mjs`); the API trusts only that entry (`TRUST_PROXY=1`, and `true` is now refused); failed logins are also limited per account (`LOGIN_ACCOUNT_RATE_LIMIT`, default 10). Re-test: blocked after 10 failed attempts on one account and after 50 per address, even with a new made-up header each time | |
| DEF-14 | Medium | Performance (SRS 5.1), Docker setup | Send 100 gradebook requests at once through the website (`2026-12-05/scripts/concurrency.mjs`) | All succeed within 3 seconds | 3 of 100 failed (`ECONNRESET` in the website's log); with 100 to 200 mixed requests at once the slowest 5% took 4.9 to 6.3 s | The API closed idle connections after 5 s while the website's proxy was about to reuse them. The API now keeps them open for 65 s. Re-test (3 runs each): no errors; 100 gradebook requests, slowest 1.7 to 2.0 s (was 6.6 s); 100 mixed requests, slowest 5% 1.8 to 2.7 s; 200 mixed requests 3.2 to 4.6 s, which is recorded in the [known limitations](known-limitations.md) | |
