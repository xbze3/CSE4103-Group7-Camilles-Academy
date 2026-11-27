import { requestContext, sendData, sendPage } from '../../lib/http.js';
import * as auditService from '../audit/audit.service.js';
import * as campusService from '../campuses/campus.service.js';
import * as activityService from './activity.service.js';
import * as settingsService from './settings.service.js';

export async function overview(_req, res) {
  sendData(res, await campusService.getAcademyOverview());
}

export async function activity(req, res) {
  sendData(res, await activityService.summarize(req.user, req.valid.query));
}

export async function getSettings(_req, res) {
  sendData(res, settingsService.describeSettings(await settingsService.getSettings()));
}

export async function updateSettings(req, res) {
  const values = await settingsService.updateSettings(req.valid.body, requestContext(req));
  sendData(res, settingsService.describeSettings(values));
}

export async function searchAuditLogs(req, res) {
  sendPage(res, await auditService.search(req.user, req.valid.query));
}
