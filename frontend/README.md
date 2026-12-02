# Frontend

Next.js (App Router, TypeScript, Tailwind CSS) web app for the Camille's Academy E-Learning Management Platform.
It is owned by Clarence Lucius (frontend architecture, teacher and student interfaces, resources, assignments, API integration).

## Run it

You need Node.js 20.12 or newer and the backend running (see the [root README](../README.md): MySQL, `npm run migrate`, `npm run seed`, `npm run dev` in `backend/`).

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

Sign in with a demo account (password `Demo#2026`), for example `shondell.williams@camilles.test` (teacher) or `kezia.franklin@camilles.test` (student).
Every seeded user, with their class and guardian links, is listed in [`DEMO_ACCOUNTS.md`](DEMO_ACCOUNTS.md).

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3000. |
| `npm run build` / `npm start` | Production build and server. |
| `npm run lint` | ESLint. |
| `npm run typecheck` | TypeScript check. |
| `npm test` | Unit tests (Vitest). |

### How it talks to the backend

The API sets an httpOnly session cookie, so the browser must call it same-origin.
`next.config.ts` forwards every `/api/*` request to the backend (default `http://localhost:4000`).
To use another address, set `BACKEND_URL` (see `.env.example`); no CORS setup is needed.

## Look and feel

The layout follows Moodle's Boost theme and keeps the academy's blue scheme: a top bar with a collapsible drawer and an account menu (change password, log out), course cards with coloured banners, a course page with a banner and secondary tabs, and a dashboard with a Timeline of what is due next.
Buttons, cards, tables, dialogs and toasts react to hover, focus and press; loading shows placeholders instead of spinners; empty states say what to do next; and the layout adapts to tablets and phones (the drawer becomes a slide-in menu and dialogs sit at the bottom).
Shared pieces live in `src/components/ui/`, and colours and motion are defined once in `src/app/globals.css`.

## What is built

| Area | Screens |
| --- | --- |
| Everyone | Sign-in, forced password change, session-expiry handling, role-based menu, responsive layout |
| Teacher | Dashboard, My Classes, class page (Resources, Assessments, Assignments, Students), test builder (draft, publish, close), assignment marking |
| Student | Dashboard, My Classes, class page, tests list, resources, assignments (submit, resubmit, status), My Grades |
| Administrator | Dashboard, Users, Campuses, Subject Classes, Enrollments, Guardian Links, Audit Logs, Settings |
| Parent / guardian | Dashboard with linked children and their released results |

Not built (no backend endpoints yet): taking a test, test grading, the gradebook, reports, announcements, notifications and participation tracking.

## Demo data for resources and assignments

The backend still answers `501 NOT_IMPLEMENTED` for the resource and assignment endpoints (and for the marks and results endpoints used with assignments).
Those screens therefore call the real endpoint first.
When it answers `501` (or `ROUTE_NOT_FOUND`), the screen switches to an in-memory demo that follows the same contract and shows a yellow **Demo data** notice.
Demo changes are kept only until the page is refreshed.
The notice also lists **what the backend actually answered** for each endpoint (request, status, error code, message and request id), so you can see why a screen is on demo data, and a **Check the backend again** button to switch to real data after the endpoint is built.
Read-only endpoints are asked once in the background to fill that list, and each fallback is also logged to the browser console as `[demo data] ...`.
As soon as the backend implements an endpoint, the real data is used and the notice disappears, with no UI change.

The contract the UI expects (paths, request and response shapes, rules) is documented at the top of:

- [`src/lib/contracts/resources.ts`](src/lib/contracts/resources.ts)
- [`src/lib/contracts/assignments.ts`](src/lib/contracts/assignments.ts)

Whoever builds those backend modules can match it, or change the contract and the small API layer in `src/features/*/api.ts` together.

## Code layout

```text
src/
  app/                  Routes (login, change-password, and the signed-in area under (app)/)
  components/           App shell, messages and the small UI kit (ui/)
  features/
    auth/               Session provider and role navigation
    classes/            My Classes, class page, dashboards
    assessments/        Test builder and lists (real API)
    resources/          Resource browsing, upload and categories
    assignments/        Assignments, submissions, marking, grades
    admin/              Administrator screens
    parent/             Parent and guardian screens
  lib/
    api/                fetch wrapper (envelopes, errors, auth failures) and API types
    contracts/          Contracts for endpoints that are not built yet
    demo/               In-memory demo versions of those endpoints
    fallback.ts         Switches to the demo on 501
```

Every request goes through `src/lib/api/client.ts`: it sends the cookie, unwraps `{ data, meta }`, throws an `ApiError` with the API's `code` and a message that is safe to show, sends the user to `/login?expired=1` on a `401`, and to `/change-password` on `403 PASSWORD_CHANGE_REQUIRED`.
