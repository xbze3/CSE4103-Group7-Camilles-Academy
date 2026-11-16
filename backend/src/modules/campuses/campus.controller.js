import { sendData } from '../../lib/http.js';
import * as campusService from './campus.service.js';

export async function list(req, res) {
  sendData(res, await campusService.listCampuses(req.user));
}

export async function overview(req, res) {
  sendData(res, await campusService.getCampusOverview(req.user, req.valid.params.id, req.valid.query));
}
