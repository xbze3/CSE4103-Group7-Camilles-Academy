# Backend

Node.js + Express REST API backed by MySQL 8.
Setup, running and testing instructions are in the [root README](../README.md); the endpoint reference is [`docs/api-reference.md`](../docs/api-reference.md) and the schema is [`docs/database.md`](../docs/database.md).

## Layout

```text
backend/
  knexfile.js                 Knex CLI entry (migrations and seeds)
  src/
    server.js                 Starts the HTTP server
    app.js                    Express app: security headers, CORS, JSON, cookies, routes, errors
    routes.js                 Mounts every module under /api (authentication required by default)
    config/env.js             Reads and validates environment variables
    db/
      knex.js                 Shared connection pool
      migrations/             Schema, one file per change
      seeds/                  Demo data (development only)
      fixtures.js             Helpers shared by the seed and the tests
    lib/                      Errors, password hashing, pagination, response helpers
    middleware/
      authenticate.js         Is the user signed in?
      authorize.js            Does their role allow this endpoint?
      scope.js                Is this class or student theirs? (wraps the ScopeGuard)
      validate.js             Validates params, query and body with zod
      security.js             Request ids and the cross-site origin check
      errorHandler.js         Turns every error into the single error shape
    modules/
      access/                 Roles, permission policy and the ScopeGuard
      auth/                   Login, logout, sessions, password change
      users/                  Accounts, user codes, cross-campus access
      campuses/               Campus lists and overviews
      admin/                  Academy overview, activity summary, settings, audit log search
      audit/                  Audit log service
      classes/                Subject classes and /me/classes
      enrollments/            Enrolment
      guardians/              Verified parent/guardian links
      assessments/            Online tests, questions, attempts and exceptions; report placeholders
      grading/                Automatic marking, marking queue, gradebook and released results
      resources/              Resources, categories and downloads
      assignments/            Assignments, submissions, marking and release
      activity/               Student activity record (platform usage and participation)
  test/
    unit/                     No database needed
    integration/              Run against a real MySQL test database
    support/                  Test database, demo school and HTTP helpers
```

## How a request flows

Each module follows the controller, service and model layering from Design Specifications section 3.3:

```text
route -> authenticate -> authorize('<permission>') -> validate(schemas) -> controller -> service -> model -> MySQL
```

- **Routes** declare the path, the permission and the input schemas.
- **Controllers** read `req.valid` and `req.user`, call one service function and send the response.
  They contain no business rules.
- **Services** hold the business rules: scope checks, transactions and audit entries.
- **Models** are the only code that writes SQL (through Knex), and map rows to API objects.

Authorization happens in two places, neither of them in handlers:

1. `authorize()` checks the role against [`modules/access/permissions.js`](src/modules/access/permissions.js).
2. Services call the ScopeGuard in [`modules/access/scope.service.js`](src/modules/access/scope.service.js) to check the specific campus, class or student, and filter list queries with `scopeToAdminCampuses()`.

## Adding a module

This is the path for the assessment, grading, resource and assignment modules.
The report endpoints in `src/modules/assessments/assessment.routes.js` are the last placeholders; replace them the same way.
File uploads go through `singleFile()` and `acceptFile()` in `src/lib/uploads.js`.

1. **Schema.** Add a migration in `src/db/migrations` (copy the naming pattern, for example `20261201000001_assessments.js`) that references `subject_classes.id` and `users.id`.
   See "Tables for other components" in [`docs/database.md`](../docs/database.md).
2. **Permissions.** Add permission names for your endpoints to `PERMISSIONS` in `src/modules/access/permissions.js`, for example `'assessments:manage': { roles: [TEACHER] }`.
3. **Routes.** Use the shared middleware:

   ```js
   router.post(
     '/classes/:classId/assignments',
     authorize('assignments:manage'),
     validate({ params: classIdParam, body: createAssignmentBody }),
     requireClassAccess('teach', 'classId'), // req.scoped.class is the authorised class
     controller.create,
   );
   ```

   `requireClassAccess(mode)` modes: `'manage'` (campus administrators), `'teach'` (plus the assigned teacher) and `'view'` (plus actively enrolled students).
   `requireStudentAccess('studentId')` admits the student, their campus administrators, their teachers and verified guardians.
4. **Services.** Reuse these instead of re-implementing them:
   - `getAuthorizedClass(user, classId, mode)` and `canAccessClass(...)` for class checks inside a service.
   - `canViewStudent(user, studentId)` and `assertCanViewStudent(...)` for student records (results, submissions, parent views).
   - `assertClassWritable(class)` to refuse changes to archived classes.
   - `record(trx, { actorId, eventType, recordType, recordId, campusId, oldValue, newValue, ip })` from `modules/audit/audit.service.js`, inside the same transaction as the change (required for grade changes, REQ-141).
   - `getSetting('uploadMaxSizeMb')` and `getSetting('defaultAttemptLimit')` from `modules/admin/settings.service.js`.
   - `paginate(query, { page, pageSize }, { orderBy, map })` and `paginationQuery` from `lib/pagination.js` for lists.
   - Throw the classes in `lib/errors.js` (`NotFoundError`, `ConflictError`, `ForbiddenError`, ...) and let the error handler format them.
5. **Tests.** Add integration tests under `test/integration`, using `resetDatabase()`, `buildWorld()` and `signIn()` from `test/support`.
   Include allowed and denied cases for each role, and at least one cross-campus probe.
   Add your endpoints to the matrix in `test/integration/permissions.test.js`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the API and restart on file changes. |
| `npm start` | Start the API. |
| `npm run migrate` | Apply pending migrations. |
| `npm run seed` | Replace all data with the demo school. |
| `npm run db:reset` | Roll back, migrate and seed. |
| `npm run lint` | ESLint. |
| `npm test` | All unit and integration tests (needs MySQL). |
| `npm run test:unit` | Unit tests only (no database). |
| `npm run test:integration` | Integration tests only. |
