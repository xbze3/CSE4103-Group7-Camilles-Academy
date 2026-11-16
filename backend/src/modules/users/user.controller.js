import { requestContext, sendData, sendPage } from '../../lib/http.js';
import * as userService from './user.service.js';

export async function create(req, res) {
  const result = await userService.createUser(req.valid.body, requestContext(req));
  sendData(res, result, 201);
}

export async function list(req, res) {
  sendPage(res, await userService.listUsers(req.user, req.valid.query));
}

export async function get(req, res) {
  sendData(res, await userService.getUser(req.user, req.valid.params.id));
}

export async function update(req, res) {
  sendData(res, await userService.updateUser(req.user, req.valid.params.id, req.valid.body, requestContext(req)));
}

export async function resetPassword(req, res) {
  sendData(
    res,
    await userService.resetPassword(req.user, req.valid.params.id, req.valid.body, requestContext(req)),
  );
}

export async function listCampusAccess(req, res) {
  sendData(res, await userService.listCampusAccess(req.user, req.valid.params.id));
}

export async function grantCampusAccess(req, res) {
  sendData(
    res,
    await userService.grantCampusAccess(req.user, req.valid.params.id, req.valid.body, requestContext(req)),
    201,
  );
}

export async function revokeCampusAccess(req, res) {
  const { id, accessId } = req.valid.params;
  await userService.revokeCampusAccess(req.user, id, accessId, requestContext(req));
  res.status(204).end();
}
