import { createApp } from './app.js';
import { config } from './config/env.js';
import { closeDb, db } from './db/knex.js';

async function main() {
  await db.raw('SELECT 1');
  const server = createApp().listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}/api (${config.env})`);
  });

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
