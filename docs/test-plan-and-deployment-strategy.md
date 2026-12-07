# Test Plan and Deployment Strategy

**Milestone 5, CSE4103 Applied Project, Group 7.** Due Friday 4 December 2026.
Camille's Academy E-Learning Management Platform (functional prototype).

This document covers WBS 5.4: how the prototype is tested before the final submission on 11 December, and how it is set up and run for the demonstration.
Related documents: [test cases](test-cases.md), [defect log](defect-log.md), [test report](test-report.md), [known limitations](known-limitations.md).

---

## Part A: Test plan

### 1. Objectives

1. Show that the core functional requirements in the SRS work, with at least **90 percent passing** (Project Plan acceptance evidence).
2. Show the **four academic-integrity controls** working, each with test cases (Charter success criteria).
3. Show that each of the **four roles** can only reach what it is allowed to (SRS 5.3, REQ-14 to REQ-19).
4. Find and close every **critical defect** before the final demonstration.

### 2. Scope

**In scope:** the five Charter modules and the features built for them.

| Module | SRS features |
| --- | --- |
| User management | F1 accounts, F4 campuses, F5 classes, F6 enrolment, F16 guardian links, F20 administration and audit |
| Role-based access | F2 login and sessions, F3 roles and permissions |
| Resources | F7 upload and sharing, F8 organisation |
| Assessments | F9 test creation, F10 taking tests, F11 assignments, F18 participation |
| Grading and feedback | F12 automatic marking, F13 manual marking, F14 gradebook, F19 dashboards |

Also in scope: academic reports with PDF download (F15) and announcements and notifications (F17), added on 2 December.

**Out of scope:** load and performance testing beyond a class-sized group; production hosting (excluded by the Project Plan).

### 3. Test levels

| Level | What it checks | How | Who |
| --- | --- | --- | --- |
| Unit | Rules with no database: permissions, attempt windows and deadlines, question shuffling, marking, gradebook cells, validation, timer maths | Node test runner (backend), Vitest (frontend) | Developers |
| Integration | Every API endpoint against a real MySQL test database, including allowed and denied cases for each role | Node test runner with supertest | Developers |
| Permission matrix | Every endpoint called as every role; a denied role must get `403` before any lookup | `test/integration/permissions.test.js` | Developers |
| Integrity controls | Time limit, attempt limit, testing window, question shuffling | `npm run test:integrity` (14 test cases) | Michael Patram to review |
| System (manual) | Whole flows in the browser, per role | The manual cases in [test cases](test-cases.md) | Testers (section 6) |
| Acceptance | The client's representative tries the main flows | Guided session, signed [acceptance record](acceptance-record.md) | Breanna Bremner, Ezra Minty |

### 4. Test environment

| Item | Version or setting |
| --- | --- |
| Node.js | 20.12 or newer (tested on 24.21) |
| MySQL | 8.0 or 8.4 (tested on 8.4.13 in Docker) |
| Browsers | Current Chrome and Edge on desktop; Chrome on Android at phone width |
| Test database | `dia_lms_test`, created, migrated and emptied by the test suite. Never point it at real data. |
| Demo data | `npm run seed` in `backend/`; accounts in `frontend/DEMO_ACCOUNTS.md` |

On MySQL 8 with binary logging, allow trigger creation once as root before migrating (`SET PERSIST log_bin_trust_function_creators = 1;`), or the audit-log protection test fails. See `docs/database.md`.

### 5. Entry and exit criteria

**Entry:** the branch builds; `npm run lint` and `npm test` pass in `backend/`; `npm run lint`, `npm run typecheck` and `npm test` pass in `frontend/`; the demo database is freshly seeded.

**Exit (ready for the final demonstration):**
- All automated tests pass.
- At least 90 percent of the in-scope requirements pass (automated or manual).
- No open defect of severity *Critical* or *High* in the [defect log](defect-log.md).
- Every manual case in [test cases](test-cases.md) has been run once by someone who did not write the feature.

### 6. Roles and schedule

| Who | Responsibility (from the README) | Test work |
| --- | --- | --- |
| Michael Patram | Authentication, permissions, assessment restrictions, grading accuracy, security | Review the permission matrix and integrity-control results; run MT-01 to MT-04, MT-12 |
| Breanna Bremner | Requirements verification, resource and assignment workflows, acceptance | Run MT-05 to MT-08; check the requirement coverage in the test report; lead acceptance |
| Ameera Mohamed | Admin screens, parent views, workflow testing | Run MT-13 to MT-16 |
| Andrea Smith | UI components, dashboards, styling, responsiveness | Run MT-17 and MT-18 (phone width, keyboard) |
| Anyootookeeuh Ward | Workflow testing, bug reporting, setup, deployment testing | Fresh-machine setup (Part B), keep the defect log |
| Clarence Lucius, Morando Edwards, Samir Mohammed | Code owners | Review the merged code in their areas; fix defects |
| Ezra Minty | Project planning and coordination | Collect results into the test report; organise the client review |

| When | What |
| --- | --- |
| Wed 2 Dec | Automated suite passing (done). Test cases, defect log and this plan written. |
| Thu 3 to Fri 4 Dec | Code owners review the pull request. M5 submitted. Fresh-machine setup test. |
| Mon 7 to Tue 8 Dec | Manual system tests by the testers; defects logged and fixed. Client review session. |
| Wed 9 to Thu 10 Dec | Final verification (WBS 6.3): full automated run, re-test of fixed defects, test report signed off. Demo recorded. |
| Fri 11 Dec | Final presentation and submission (M6). |

### 7. Defect management

Every problem found goes in the [defect log](defect-log.md) with steps to reproduce, the requirement it affects and a severity:

| Severity | Meaning | Rule |
| --- | --- | --- |
| Critical | Data loss, a security or privacy breach (for example another student's work or marks visible), or a core flow impossible | Fix before anything else; blocks the demo |
| High | A core flow is wrong or blocked for some users, with no workaround | Fix before final verification |
| Medium | Wrong but has a workaround, or affects a secondary feature | Fix if time allows; otherwise list as a known limitation |
| Low | Wording, layout or polish | Fix when convenient |

A defect is closed only after someone other than the person who fixed it has re-tested it.

### 8. Deliverables

[Test cases](test-cases.md), [defect log](defect-log.md), [test report](test-report.md) (with the requirement coverage), [known limitations](known-limitations.md), [user guide](user-guide.md) and the signed [acceptance record](acceptance-record.md).

---

## Part B: Deployment strategy

The Project Plan excludes long-term production hosting.
The prototype is deployed for **development, testing and the demonstration**; this part says how, and what would change for a real launch.

### 1. Environments

| Environment | Purpose | Where | Data |
| --- | --- | --- | --- |
| Development | Building features | Each developer's machine | Demo seed |
| Test | Automated tests | Same machine, separate database (`dia_lms_test`) | Created and wiped by the tests |
| Demonstration | The final presentation and client review | One prepared laptop (primary) and a hosted copy (backup) | Fresh demo seed |

### 2. Components

| Component | Technology | Runs as |
| --- | --- | --- |
| Frontend | Next.js 16 (React) | `npm run build` then `npm start` on port 3000; forwards `/api` to the backend |
| Backend | Node.js and Express 5 | `npm start` on port 4000 |
| Database | MySQL 8.4 | Local install, Docker (`mysql:8.4`) or a managed MySQL service |
| Uploaded files | Local folder | `backend/uploads` (`UPLOAD_DIR`) |

The browser only ever talks to the frontend's origin; the session cookie is httpOnly and same-origin.

### 3. Setting up a machine

**With Docker (recommended for testing, the demo and any shared copy).** The repository includes a `docker-compose.yml` that runs MySQL 8.4, the API and the website together. On a machine with Docker:

```bash
git clone https://github.com/xbze3/CSE4103-Applied-Project-Prototype.git
cd CSE4103-Applied-Project-Prototype
docker compose up -d --build     # first run builds the images
docker compose run --rm seed     # load the demo school
```

Then open `http://localhost:3000`. Migrations run automatically whenever the API starts, MySQL is configured for the audit-log triggers, and the database and uploads are kept in Docker volumes. Optional settings go in a `.env` file copied from `.env.docker.example`. The root `README.md` ("Run with Docker") lists the everyday commands and fixes for common problems.

**Without Docker (for developers changing the code).** Follow the root `README.md` ("Getting started without Docker"): install Node.js 20.12+ and MySQL 8, create the database user, copy `backend/.env.example` to `.env`, run `npm run migrate` and `npm run seed`, then start the backend (`npm run dev`) and the frontend (`npm run dev`).

Anyootookeeuh Ward tests the Docker steps on a machine that has never run the project, and records any missing step in the defect log.

### 4. Configuration

| Variable | Demo value | Note |
| --- | --- | --- |
| `NODE_ENV` | `production` for the hosted copy, `development` locally | `production` refuses the demo seed |
| `JWT_SECRET` | Long random value, different per environment | Never committed |
| `COOKIE_SECURE` | `true` when served over HTTPS | |
| `CORS_ORIGINS` | The frontend's address | |
| `TRUST_PROXY` | `1` in Docker (the website is one proxy); add one for each proxy in front, such as Caddy or a hosting load balancer | So rate limits see real client addresses. `true` is refused, because it trusts addresses a client makes up (DEF-13) |
| `UPLOAD_DIR` | Default `uploads` | Must be on persistent storage |
| `uploadMaxSizeMb` (setting) | 50 | Changed by an academy-wide administrator in Settings |

Secrets live only in `.env` (git ignores it) or in the hosting provider's secret settings.

### 5. Release procedure for the demonstration

1. Merge the reviewed pull request into `main`; tag it (for example `v1.0-demo`).
2. On the demo laptop: `git pull`, then `docker compose up -d --build`.
3. Load fresh demo data: `docker compose run --rm seed`.
4. Run the automated suites once from a development checkout (`npm test` in `backend/` and `frontend/`).
5. Walk through the [demo video script](demo-video-script.md) once before presenting.
6. Keep a second machine (or a hosted copy, section 7) running the same tag as a backup.

### 6. Database changes, backups and rollback

- Schema changes are Knex migrations in `backend/src/db/migrations`; never edit one that has been shared, add a new one.
- Before migrating anything that holds real data: back up the database **and** the upload folder together, because files are referenced by the database. With Docker: `docker compose exec db mysqldump -u root -p dia_lms > backup.sql`, and copy the `uploads` volume.
- Roll back a release by checking out the previous tag, restoring the backup and restarting both services. `npm run migrate:rollback` is for development only.

### 7. Hosted backup option

For a copy reachable from another computer (for example during the presentation), the simplest setup is one small virtual machine with Docker running the same `docker compose up -d --build`, behind HTTPS (for example Caddy), with `APP_URL`, `COOKIE_SECURE=true` and new passwords and `JWT_SECRET` in `.env`.
A platform such as Render can also run both Node services with a managed MySQL database; uploaded files then need a persistent disk.
Either way: `NODE_ENV=production`, `COOKIE_SECURE=true`, `TRUST_PROXY` set to the number of proxies in front of the API (section 4), a fresh `JWT_SECRET`, and no demo accounts with known passwords exposed beyond the presentation.

### 8. Before a real launch (out of scope for the prototype)

Production hosting with monitoring and automatic backups; file storage on an object store with virus scanning; email for password resets; the unbuilt features in [known limitations](known-limitations.md); a load test with the academy's real numbers; a privacy review of student data handling; and replacing every demo account.
