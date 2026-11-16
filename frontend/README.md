# Frontend

This folder is reserved for the React frontend.
It is owned by Clarence Lucius (frontend architecture, teacher and student interfaces, API integration), with Andrea Smith (login screen, dashboards, styling, responsiveness) and Ameera Mohamed (admin screens, parent/guardian views).

No frontend code lives here yet.

## Connecting to the backend

- The API runs at `http://localhost:4000/api` (see the root `README.md` for setup and demo accounts).
- The full endpoint list, request bodies and error codes are in [`docs/api-reference.md`](../docs/api-reference.md).
- Sessions use an httpOnly cookie, so send every request with credentials (`fetch(url, { credentials: 'include' })` or `axios.defaults.withCredentials = true`).
- During development, proxy `/api` to the backend so the cookie is same-origin, for example in `vite.config.js`:

```js
export default {
  server: {
    proxy: { '/api': 'http://localhost:4000' },
  },
};
```

- If you call the API from another origin instead, add that origin to `CORS_ORIGINS` in `backend/.env`.
- After login, send the user to `data.dashboard` from the response (`/admin`, `/teacher`, `/student` or `/parent`).
- When `data.mustChangePassword` is `true`, show the change-password screen first; every other endpoint answers `403 PASSWORD_CHANGE_REQUIRED` until the password is changed.
