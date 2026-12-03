# CSE4103 - Applied Project - Prototype

E-Learning Management Platform prototype for Camille's Academy Inc., built by Group 7.

The platform gives students, teachers, administrators and parents/guardians one place to manage learning resources, online assessments, grading and academic records across the academy's four campuses: Soesdyke, Diamond, Crane and Lusignan.
The requirements and design are in [`docs/`](docs/).

## Contents

- [Repository structure](#repository-structure)
- [Technology](#technology)
- [Run with Docker (easiest)](#run-with-docker-easiest)
- [Getting started without Docker (for development)](#getting-started-without-docker-for-development)
- [Running the tests](#running-the-tests)
- [API overview](#api-overview)
- [Team responsibilities](#team-responsibilities)
- [Project documents](#project-documents)

## Repository structure

```text
.
├── backend/     Node.js + Express REST API and MySQL schema (see backend/README.md)
├── frontend/    Next.js frontend (see frontend/README.md)
└── docs/        Project Plan, SRS, Design Specifications, charter, concept note,
                 API reference and database design
```

## Technology

| Layer | Choice |
| --- | --- |
| Frontend | React (in `frontend/`, not started yet) |
| Backend | Node.js 20.12 or newer, Express 5 |
| Database | MySQL 8 (8.0 or 8.4 LTS) through Knex migrations |
| Authentication | Argon2id password hashing, signed session token in an httpOnly cookie, server-side sessions with a 30-minute idle timeout |
| Validation | zod schemas at every endpoint |
| Tests | Node's built-in test runner, supertest, a real MySQL test database |

The Design Specifications allow MongoDB Atlas or MySQL.
MySQL was chosen because the data design (section 2.4) is relational: its tables, keys and rules (unique identifiers, no duplicate active enrolments, records kept on deactivation, audited multi-step changes) map directly onto SQL constraints and transactions.
[`docs/database.md`](docs/database.md) explains the choice and the schema in detail.

## Run with Docker (easiest)

This runs the whole platform (database, API and website) with nothing else to install.

**You need:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows or macOS) or Docker Engine with Compose (Linux), running.
Nothing else: no Node.js, no MySQL, no configuration.

**1. Get the code and start it** (in a terminal, in the folder where you keep projects):

```bash
git clone https://github.com/xbze3/CSE4103-Applied-Project-Prototype.git
cd CSE4103-Applied-Project-Prototype
docker compose up -d --build
```

The first run downloads and builds everything, which takes a few minutes and needs internet access.
Later starts take seconds.

**2. Load the demo school** (once, or whenever you want to start fresh):

```bash
docker compose run --rm seed
```

**3. Open <http://localhost:3000>** and sign in with an account from [`frontend/DEMO_ACCOUNTS.md`](frontend/DEMO_ACCOUNTS.md), for example `kezia.franklin@camilles.test` (student) or `shondell.williams@camilles.test` (teacher). Every demo password is `Demo#2026`.

### Everyday commands

| Task | Command |
| --- | --- |
| Start (after the first time) | `docker compose up -d` |
| Stop (data is kept) | `docker compose down` |
| Get the latest code and rebuild | `git pull`, then `docker compose up -d --build` |
| Reset to the demo school | `docker compose run --rm seed` |
| See what is running | `docker compose ps` |
| Read the logs | `docker compose logs -f backend` (or `frontend`, `db`) |
| Delete everything, including all data | `docker compose down -v` |

### What runs

| Container | What it is | Reachable at |
| --- | --- | --- |
| `frontend` | The website (Next.js production build) | <http://localhost:3000> |
| `backend` | The API; it applies database migrations every time it starts | Inside Docker only (the website forwards `/api` to it) |
| `db` | MySQL 8.4 | Inside Docker only, so it never clashes with a MySQL already on your computer |

The database and uploaded files are kept in Docker volumes (`db-data`, `uploads`), so they survive restarts and rebuilds until you run `docker compose down -v`.

### Settings

It works without any settings on your own computer.
To change something (for example the port, or the passwords before running it where other people can reach it), copy [`.env.docker.example`](.env.docker.example) to `.env` in the same folder and edit it.

- **Port 3000 is already in use:** set `APP_PORT=3100` and `APP_URL=http://localhost:3100` in `.env`, then `docker compose up -d`.
- **Opening it from another computer:** set `APP_URL` to the address people type (for example `http://192.168.1.20:3000`), then `docker compose up -d`.
- **Anywhere other people can reach:** change `DB_PASSWORD`, `DB_ROOT_PASSWORD` and `JWT_SECRET` before the first start, and use HTTPS with `COOKIE_SECURE=true`.

### If something goes wrong

- **"Cannot connect to the Docker daemon"** or similar: start Docker Desktop and wait until it says it is running.
- **The website shows "The backend server is not responding"** just after starting: the API waits for MySQL, which takes up to a minute on the first start. Check `docker compose ps`; when `backend` says `healthy`, reload the page.
- **Sign-in fails with the demo accounts:** load the demo school with `docker compose run --rm seed`.

## Getting started without Docker (for development)

Use this when you are changing the code and want it to reload as you edit.

### 1. Prerequisites

- Node.js 20.12 or newer (`node --version`).
- MySQL 8.0 or 8.4. Any of these works:
  - MySQL Community Server installed locally (Windows, macOS or Linux).
  - Docker: `docker run --name dia-mysql -e MYSQL_ROOT_PASSWORD=rootpw -p 3306:3306 -d mysql:8.4`
  - A hosted MySQL database.

### 2. Create the database and user

Connect as the MySQL root user (`mysql -u root -p`) and run:

```sql
CREATE DATABASE dia_lms CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'dia'@'localhost' IDENTIFIED BY 'choose-a-password';
CREATE USER 'dia'@'%' IDENTIFIED BY 'choose-a-password';
-- Covers dia_lms and the test database dia_lms_test.
GRANT ALL PRIVILEGES ON `dia\_lms%`.* TO 'dia'@'localhost';
GRANT ALL PRIVILEGES ON `dia\_lms%`.* TO 'dia'@'%';
-- Lets the migration install the audit log's append-only triggers.
SET GLOBAL log_bin_trust_function_creators = 1;
```

The `'%'` user is needed when MySQL runs in Docker, because the connection then arrives from outside the container.

### 3. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`: set `DB_PORT`, `DB_USER` and `DB_PASSWORD`, and replace `JWT_SECRET` with a long random value:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Every variable is described in [`backend/.env.example`](backend/.env.example).

### 4. Create the tables and load demo data

```bash
npm run migrate
npm run seed
```

The seed creates a demo school: an academy-wide administrator, one administrator per campus, two teachers, four students and one parent per campus, two classes per campus with enrolments, verified guardian links, and one teacher authorised to teach on a second campus.
Diamond's Form 4 Mathematics class also gets one open test and one draft test.
All data is fictional.

### 5. Start the API

```bash
npm run dev
```

The API listens on `http://localhost:4000/api`; check it with `curl http://localhost:4000/api/health`.

### Demo accounts

Every demo account uses the password `Demo#2026` (local development only).
Sign in with the email or the user code.
The year in each code is the year the seed was run.

| Role | Email | User code |
| --- | --- | --- |
| Academy-wide administrator | `principal@camilles.test` | `DIA-ADM-26-0001` |
| Diamond campus administrator | `admin.diamond@camilles.test` | `DIA-ADM-26-0002` |
| Crane campus administrator | `admin.crane@camilles.test` | `CRA-ADM-26-0001` |
| Teacher (Diamond) | `shondell.williams@camilles.test` | `DIA-TEA-26-0001` |
| Teacher (Diamond, also authorised for Crane) | `rajesh.persaud@camilles.test` | `DIA-TEA-26-0002` |
| Student (Diamond) | `kezia.franklin@camilles.test` | `DIA-STU-26-0001` |
| Parent of Kezia Franklin | `winston.franklin@camilles.test` | `DIA-PAR-26-0001` |

Other campuses follow the same pattern (`admin.soesdyke@`, `admin.lusignan@`, and so on).

## Running the tests

The integration tests run against a real MySQL database named `<DB_NAME>_test` (for example `dia_lms_test`).
They create and migrate it automatically and empty it before each test, so never point `TEST_DB_NAME` at a database with data you need.

```bash
cd backend
npm run lint
npm test                  # unit + integration tests
npm run test:unit         # no database needed
npm run test:integration
```

The suite covers login and sessions, password changes, user management, campuses, settings, the audit log, classes, enrolment (including bulk and concurrent enrolment), cross-campus isolation, online tests and attempts, the four integrity controls, marking and the gradebook, resources and uploads, assignments, reports, announcements and notifications, and a permission matrix that calls every endpoint as every role.

`npm run test:integrity` runs only the integrity-control test cases (time limit, attempt limit, testing window and question shuffling).

On MySQL 8 with binary logging (the default, including the Docker image), the audit-log triggers need `log_bin_trust_function_creators` before migrating, or the "entries cannot be edited or deleted" test fails.
See [Audit triggers and MySQL privileges](docs/database.md#audit-triggers-and-mysql-privileges).

## API overview

All endpoints are under `/api`.
Every endpoint except login and the health check requires a signed-in user.
The full reference, with request and response bodies and error codes, is [`docs/api-reference.md`](docs/api-reference.md).

| Area | Endpoints | Who |
| --- | --- | --- |
| Authentication | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password` | Everyone |
| Users | `POST /users`, `GET /users`, `GET /users/:id`, `PATCH /users/:id`, `POST /users/:id/reset-password` | Administrators |
| Cross-campus access | `GET /users/:id/campus-access`, `POST /users/:id/campus-access`, `DELETE /users/:id/campus-access/:accessId` | Administrators (granting: academy-wide) |
| Campuses | `GET /campuses`, `GET /campuses/:id/overview` | Administrators |
| Administration | `GET /admin/overview`, `GET /admin/activity`, `GET /admin/settings`, `PUT /admin/settings`, `GET /admin/audit-logs` | Administrators (overview and settings changes: academy-wide) |
| Guardian links | `POST /parent-links`, `GET /parent-links`, `PATCH /parent-links/:id` | Administrators; parents read their own |
| Classes | `POST /classes`, `GET /classes`, `GET /classes/:id`, `PATCH /classes/:id`, `POST /classes/:id/archive`, `GET /classes/:id/students` | Administrators; teachers and students where noted |
| My classes | `GET /me/classes` | Teachers and students |
| Enrolment | `POST /enrollments` (bulk), `GET /enrollments`, `GET /enrollments/:id`, `PATCH /enrollments/:id` | Administrators |
| Online tests | `POST /assessments`, `GET /assessments/:id`, `PATCH /assessments/:id`, `POST /assessments/:id/publish`, `POST /assessments/:id/close`, `GET /classes/:classId/assessments`, `POST /assessments/:id/exceptions`, `GET /assessments/:id/results` | Class teachers; campus administrators read |
| My tests | `GET /me/assessments` | Students |
| Attempts | `POST /assessments/:id/attempts`, `GET /attempts/:id`, `PATCH /attempts/:id/responses`, `POST /attempts/:id/submit` | Students (teachers read) |
| Marking and gradebook | `GET /grading/queue`, `PUT /attempts/:id/marks`, `POST /grades/publish`, `PATCH /grades/:id`, `GET /classes/:classId/gradebook`, `POST /classes/:classId/grades/manual` | Class teachers; administrators read |
| Results | `GET /me/grades`, `GET /students/:studentId/results` | Students; parents, teachers and administrators of that student |
| Resources | `GET` and `POST /classes/:classId/resources`, `PATCH` and `DELETE /resources/:id`, `PUT /resources/:id/file`, `GET /resources/:id/download`, categories under `/classes/:classId/categories` | Class teachers; enrolled students read and download |
| Reports | `POST /reports/preview`, `POST /reports/pdf` | Teachers and administrators; students (own) and parents (their child) |
| Announcements | `GET`, `POST /announcements`, `GET /announcements/managed`, `PATCH` and `DELETE /announcements/:id`, `POST /announcements/:id/read` | Everyone reads; teachers and administrators post |
| Notifications | `GET /me/notifications`, `POST /me/notifications/read` | Everyone |
| Assignments | `GET`, `POST` and `PATCH /classes/:classId/assignments`, `POST` and `GET /assignments/:id/submissions`, `GET /submissions/:id/download`, `PUT /submissions/:id/grade`, `POST /assignments/:id/grades/release` | Class teachers; enrolled students submit |

Responses use `{ "data": ... }` (plus `meta` for paginated lists); errors use `{ "error": { "code", "message", "details", "requestId" } }`.
Records outside a user's campuses, classes or linked children answer `404`, so changing an id in a request never reveals another campus's data.

Every endpoint in the Design Specifications is implemented.

## Team responsibilities

| Member | Responsibilities |
| --- | --- |
| Samir Mohammed | Database architecture, authentication, authorization, user management, campuses, classes, enrolment and core backend APIs (`backend/` core modules, `docs/api-reference.md`, `docs/database.md`) |
| Morando Edwards | Assessments, questions, attempts, time limits, submissions, grading, feedback and results (`backend/src/modules/assessments`) |
| Clarence Lucius | Main frontend architecture, teacher and student interfaces, resources, assignments and API integration (`frontend/`, `backend/src/modules/resources`) |
| Andrea Smith | Test UI components, login screen, dashboards, styling and responsiveness |
| Breanna Bremner | Requirements verification, resource and assignment workflows, acceptance testing |
| Michael Patram | Testing authentication, permissions, assessment restrictions, grading accuracy and security |
| Ameera Mohamed | Admin screens, parent/guardian views and workflow testing |
| Anyootookeeuh Ward | Workflow testing, bug reporting, setup, deployment testing and troubleshooting |
| Ezra Minty | Project planning and coordination (Project Plan) |

How to build a new backend module on top of the shared authentication, permission and campus-scope checks is described in [`backend/README.md`](backend/README.md#adding-a-module).

## Project documents

| Document | Description |
| --- | --- |
| [Project Plan](docs/CSE4103%20-%20Applied%20Project%20-%20Group%207%20-%20Project%20Plan.md) | Scope, milestones, WBS and schedule |
| [Software Requirements Specification](docs/CSE4103%20-%20Applied%20Project%20-%20Group%207%20-%20SRS.md) | Features F1 to F20 and requirements REQ-1 to REQ-148 |
| [Design Specifications](docs/CSE4103%20-%20Applied%20Project%20-%20Group%207%20-%20Design%20Specifications.md) | Data design, architecture, components and interfaces |
| [Project Charter](docs/Project%20Charter.docx) | Approved project charter |
| [Concept Note](docs/concept%20note.docx) | Original concept note |
| [API Reference](docs/api-reference.md) | Endpoints for frontend integration |
| [Database Design](docs/database.md) | Schema, integrity rules and migrations |
