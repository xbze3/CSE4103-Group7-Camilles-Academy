import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './auth.controller.js';
import { changePasswordBody, loginBody } from './auth.schemas.js';

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.auth.loginRateLimit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler() {
    throw new AppError(429, 'RATE_LIMITED', 'Too many login attempts. Please wait and try again.');
  },
});

// Per account, so changing addresses does not help: only failed attempts count, keyed on the
// identifier as typed (trimmed, any case), so a forgotten password does not lock others out.
const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.auth.loginAccountRateLimit,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `account:${String(req.body?.identifier ?? '').trim().toLowerCase().slice(0, 254)}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler() {
    throw new AppError(429, 'RATE_LIMITED', 'Too many failed sign-in attempts for this account. Please wait and try again.');
  },
});

// Change-password checks the current password, so a stolen session could use it to guess
// the password. Only failed attempts count, per account.
const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `user:${req.user.id}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler() {
    throw new AppError(429, 'RATE_LIMITED', 'Too many password change attempts. Please wait and try again.');
  },
});

export const authRouter = Router();

authRouter.post('/login', loginLimiter, loginAccountLimiter, validate({ body: loginBody }), controller.login);

// Reachable while a temporary password is pending, so the user can still change it.
const signedIn = authenticate({ allowPendingPasswordChange: true });
authRouter.post('/logout', signedIn, controller.logout);
authRouter.get('/me', signedIn, controller.me);
authRouter.post(
  '/change-password',
  signedIn,
  changePasswordLimiter,
  validate({ body: changePasswordBody }),
  controller.changePassword,
);
