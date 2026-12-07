import { createApp } from './app.js';
import { config } from './config/env.js';
import { closeDb, db } from './db/knex.js';

const KEEP_ALIVE_MS = 65_000;

async function main() {
  await db.raw('SELECT 1');
  const server = createApp().listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}/api (${config.env})`);
  });
  // The website's proxy keeps idle connections open with no time limit and reuses them. Node's
  // default is to close them after 5 s, and a request sent at that moment fails with
  // ECONNRESET (DEF-14). Keeping them longer makes that race rare.
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  server.headersTimeout = KEEP_ALIVE_MS + 1_000;

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Failed to start the API:', error.message);
  process.exit(1);
});
