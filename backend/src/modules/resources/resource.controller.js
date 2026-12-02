import { sendData } from '../../lib/http.js';
import * as resourceService from './resource.service.js';

export async function list(req, res) {
  sendData(res, await resourceService.listResources(req.user, req.scoped.class.id, req.valid.query));
}

export async function create(req, res) {
  sendData(res, await resourceService.createResource(req.user, req.scoped.class, req.valid.body, req.file), 201);
}

export async function update(req, res) {
  sendData(res, await resourceService.updateResource(req.user, req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await resourceService.removeResource(req.user, req.valid.params.id);
  res.status(204).end();
}

export async function replaceFile(req, res) {
  sendData(res, await resourceService.replaceFile(req.user, req.valid.params.id, req.file));
}

export async function download(req, res) {
  await resourceService.download(req.user, req.valid.params.id, res);
}

export async function listCategories(req, res) {
  sendData(res, await resourceService.listCategories(req.scoped.class.id));
}

export async function createCategory(req, res) {
  sendData(res, await resourceService.createCategory(req.scoped.class, req.valid.body.name), 201);
}

export async function renameCategory(req, res) {
  sendData(res, await resourceService.renameCategory(req.scoped.class, req.valid.params.id, req.valid.body.name));
}

export async function deleteCategory(req, res) {
  await resourceService.deleteCategory(req.scoped.class, req.valid.params.id);
  res.status(204).end();
}
