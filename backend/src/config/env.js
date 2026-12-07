import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Values already present in the process environment win over the .env file.
const envFile = process.env.ENV_FILE ?? path.join(backendRoot, '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

// How many proxies in front of the API add the client's address to X-Forwarded-For. Express
// then takes the address that many entries from the right, which a client cannot forge.
// "true" would believe the whole header, including entries the client wrote, so it is refused.
const trustProxyHops = z
  .string()
  .regex(/^(false|\d+)$/, 'Use false, or the number of proxies in front of the API (for example 1)')
  .transform((value) => (value === 'false' ? 0 : Number(value)));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().min(1).default('dia_lms'),
  TEST_DB_NAME: z.string().min(1).optional(),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  SESSION_MAX_AGE_HOURS: z.coerce.number().positive().default(12),
  COOKIE_SECURE: booleanString.optional(),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000'),
  TRUST_PROXY: trustProxyHops.default('false'),
  LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(20),
  LOGIN_ACCOUNT_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  UPLOAD_DIR: z.string().min(1).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid backend configuration (see backend/.env.example):\n${problems.join('\n')}`);
}

const env = parsed.data;
const isTest = env.NODE_ENV === 'test';

export const config = Object.freeze({
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest,
  port: env.PORT,
  db: Object.freeze({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: isTest ? (env.TEST_DB_NAME ?? `${env.DB_NAME}_test`) : env.DB_NAME,
    poolMax: env.DB_POOL_MAX,
  }),
  auth: Object.freeze({
    jwtSecret: env.JWT_SECRET,
    sessionMaxAgeHours: env.SESSION_MAX_AGE_HOURS,
    cookieName: 'dia_session',
    cookieSecure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    loginRateLimit: env.LOGIN_RATE_LIMIT,
    loginAccountRateLimit: env.LOGIN_ACCOUNT_RATE_LIMIT,
  }),
  corsOrigins: Object.freeze(
    env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ),
  // 0 means requests come straight from clients. Express treats false and 0 the same.
  trustProxy: env.TRUST_PROXY,
  // Uploaded resources and submissions. Kept out of git (see .gitignore).
  uploadDir: path.resolve(backendRoot, env.UPLOAD_DIR ?? 'uploads'),
});
