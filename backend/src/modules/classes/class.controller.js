import { requestContext, sendData, sendPage } from '../../lib/http.js';
import * as classService from './class.service.js';

export async function create(req, res) {
  sendData(res, await classService.createClass(req.valid.body, requestContext(req)), 201);
}

export async function list(req, res) {
  sendPage(res, await classService.listClasses(req.user, req.valid.query));
}

export async function get(req, res) {
  sendData(res, await classService.getClass(req.user, req.valid.params.id));
}

export async function update(req, res) {
  sendData(
    res,
    await classService.updateClass(req.user, req.valid.params.id, req.valid.body, requestContext(req)),
  );
}

export async function archive(req, res) {
  sendData(res, await classService.archiveClass(req.user, req.valid.params.id, requestContext(req)));
}

export async function students(req, res) {
  sendData(res, await classService.listClassStudents(req.user, req.valid.params.id, req.valid.query));
}

export async function myClasses(req, res) {
  sendData(res, await classService.listMyClasses(req.user, req.valid.query));
}
