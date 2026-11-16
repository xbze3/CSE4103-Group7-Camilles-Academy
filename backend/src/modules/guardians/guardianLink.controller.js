import { requestContext, sendData, sendPage } from '../../lib/http.js';
import * as guardianLinkService from './guardianLink.service.js';

export async function create(req, res) {
  sendData(res, await guardianLinkService.createLink(req.user, req.valid.body, requestContext(req)), 201);
}

export async function list(req, res) {
  sendPage(res, await guardianLinkService.listLinks(req.user, req.valid.query));
}

export async function update(req, res) {
  sendData(
    res,
    await guardianLinkService.updateLink(req.user, req.valid.params.id, req.valid.body, requestContext(req)),
  );
}
