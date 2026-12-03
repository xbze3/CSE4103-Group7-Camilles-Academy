# Test Report

WBS 5.3 and 6.3. Results of testing the functional prototype against the [test plan](test-plan-and-deployment-strategy.md).

**Status: draft, 2 December 2026.** The automated results were updated on 2 December after reports (F15) and announcements and notifications (F17) were added.
The manual system tests, the client review and the sign-off are still to be filled in by the team (sections 3, 5 and 6).

## 1. Summary

| Acceptance evidence (Project Plan) | Target | Result |
| --- | --- | --- |
| Five core modules demonstrated | 5 | All 5 built and covered by passing automated tests |
| Four user roles demonstrated | 4 | All 4 work on real data (checked in the developer walk-through) |
| Integrity controls with test cases | At least 4 | 4 controls, 14 passing test cases (`npm run test:integrity`) |
| Core functional requirements passing | At least 90% | All 148 SRS requirements are built; 140 (95%) are checked by passing automated tests, and the other 8 (dashboards) await the manual tests |
| Critical defects closed | 100% | No open defects; 8 fixed, awaiting re-test ([defect log](defect-log.md)) |

## 2. Automated test results

Run on Wednesday 2 December 2026: Node.js 24.21, MySQL 8.4.13 (Docker), Windows 11.

| Suite | Command | Tests | Passed | Failed |
| --- | --- | --- | --- | --- |
| Backend unit and integration | `npm test` in `backend/` | 247 | 247 | 0 |
| Integrity controls only | `npm run test:integrity` | 14 | 14 | 0 |
| Frontend unit | `npm test` in `frontend/` | 60 (9 files) | 60 | 0 |
| Lint and type checks | `npm run lint` (both), `npm run typecheck` (frontend) | | Pass | |

The backend suite runs against a real MySQL database and includes a permission matrix that calls every endpoint as every role (administrator, campus administrator, teacher, student and parent), checking each is allowed or refused exactly as the access policy says.

## 3. Manual system tests

From the [test cases](test-cases.md). To be completed by the testers named in the test plan.

| Case | Developer walk-through (2 Dec) | Tester | Result | Date |
| --- | --- | --- | --- | --- |
| MT-02 Take a test | Pass | | | |
| MT-03 Time runs out | Pass | | | |
| MT-04 Attempt limit | Pass | | | |
| MT-05 Resources (teacher side) | Pass | | | |
| MT-08 Mark and release an assignment | Pass | | | |
| MT-09 Build and publish a test | Pass | | | |
| MT-10 Mark a short answer and release | Pass | | | |
| MT-11 Released result with answer key | Pass | | | |
| MT-13 Parent sees own child only | Pass | | | |
| MT-01, 06, 07, 12, 14 to 24 | Not run | | | |

## 4. Requirement coverage

148 functional requirements in the SRS (REQ-1 to REQ-148).

| Feature | Requirements | Count | Status |
| --- | --- | --- | --- |
| F1 to F6: accounts, login, roles, campuses, classes, enrolment | REQ-1 to 36 | 36 | Built; automated tests pass |
| F7, F8: resources | REQ-37 to 49 | 13 | Built; automated tests pass |
| F9, F10: tests and taking tests | REQ-50 to 67 | 18 | Built; automated tests pass |
| F11: assignments | REQ-68 to 76 | 9 | Built; automated tests pass |
| F12 to F14: marking and gradebook | REQ-77 to 99 | 23 | Built; automated tests pass |
| F15: academic reports | REQ-100 to 107 | 8 | Built; automated tests pass |
| F16: parent portal | REQ-108 to 114 | 7 | Built; automated tests pass |
| F17: announcements and notifications | REQ-115 to 122 | 8 | Built; automated tests pass |
| F18: participation and activity | REQ-123 to 130 | 8 | Built; automated tests pass |
| F19: role dashboards | REQ-131 to 138 | 8 | Built; checked in the developer walk-through, manual tests pending |
| F20: administration and audit | REQ-139 to 148 | 10 | Built; automated tests pass |

- Whole SRS: 148 of 148 requirements built. Checked by passing automated tests: 140 (95%).
- The remaining 8 are the role dashboards (F19), which are visual and checked by the manual cases.
- Coverage is recorded per feature. A few requirements are visual (for example the countdown display, REQ-60, and the dashboards, REQ-131 to 138) and are confirmed by the manual cases.

## 5. Client review

To be completed after the session with Camille's Academy (WBS 6.1).

| Date | Attended | Feedback | Changes agreed |
| --- | --- | --- | --- |
| | | | |

## 6. Sign-off

The prototype meets the exit criteria in the test plan when every row in section 1 is met, section 3 is complete with no failures left open, and the [defect log](defect-log.md) has no open Critical or High defects.

| Role | Name | Date | Signature |
| --- | --- | --- | --- |
| Project manager | Ezra Minty | | |
| Testing lead | | | |
