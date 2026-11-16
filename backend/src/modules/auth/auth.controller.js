import { sendData } from '../../lib/http.js';
import { DASHBOARD_PATHS } from '../access/roles.js';
import * as authService from './auth.service.js';
import { clearSessionCookie, setSessionCookie } from './cookies.js';

function sessionView(user) {
  return {
    user,
    dashboard: DASHBOARD_PATHS[user.role],
    mustChangePassword: user.mustChangePassword,
  };
}

export async function login(req, res) {
  const { identifier, password } = req.valid.body;
  const result = await authService.login({
    identifier,
    password,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  setSessionCookie(res, result.token, result.idleTimeoutMinutes);
  sendData(res, sessionView(result.user));
}

export async function logout(req, res) {
  await authService.logout({ user: req.user, session: req.session, ip: req.ip });
  clearSessionCookie(res);
  res.status(204).end();
}

export function me(req, res) {
  sendData(res, sessionView(req.user));
}

export async function changePassword(req, res) {
  await authService.changePassword({
    user: req.user,
    session: req.session,
    ...req.valid.body,
    ip: req.ip,
  });
  const user = await authService.loadAuthUser(req.user.id);
  sendData(res, sessionView(user));
}
