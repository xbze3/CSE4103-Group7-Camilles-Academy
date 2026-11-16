import knex from 'knex';
import { knexConfig } from './knexConfig.js';

/** Shared connection pool. Models accept an optional transaction and default to this. */
export const db = knex(knexConfig);

export async function closeDb() {
  await db.destroy();
}
