import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config/env.js';

const dbDir = path.dirname(fileURLToPath(import.meta.url));

export const knexConfig = {
  client: 'mysql2',
  connection: {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    timezone: 'Z',
    charset: 'utf8mb4',
    supportBigNumbers: true,
  },
  pool: {
    min: 0,
    max: config.db.poolMax,
    // All timestamps are stored and compared in UTC.
    afterCreate(connection, done) {
      connection.query("SET time_zone = '+00:00'", (error) => done(error, connection));
    },
  },
  migrations: {
    directory: path.join(dbDir, 'migrations'),
    tableName: 'knex_migrations',
    loadExtensions: ['.js'],
  },
  seeds: {
    directory: path.join(dbDir, 'seeds'),
    loadExtensions: ['.js'],
  },
};
