// Preloaded by `npm test` (node --import) into every test process before any app module.
process.env.NODE_ENV = 'test';
// Login throttling is covered by its own test; the rest of the suite logs in freely.
process.env.LOGIN_RATE_LIMIT ??= '100000';
process.env.LOGIN_ACCOUNT_RATE_LIMIT ??= '100000';
// Lets the unit tests run on a fresh clone without backend/.env. Integration tests still
// need real database settings from .env or the environment.
process.env.JWT_SECRET ??= 'test-only-secret-not-used-outside-the-test-suite';
process.env.DB_USER ??= 'dia';
// Uploads made by the tests go to a throwaway folder, never the development one.
process.env.UPLOAD_DIR ??= (await import('node:path')).join((await import('node:os')).tmpdir(), 'dia-lms-test-uploads');
