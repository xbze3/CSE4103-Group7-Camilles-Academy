import { requestContext, sendData } from '../../lib/http.js';
import * as assignmentService from './assignment.service.js';

export async function list(req, res) {
  sendData(res, await assignmentService.listAssignments(req.user, req.scoped.class.id));
}

export async function create(req, res) {
  sendData(res, await assignmentService.createAssignment(req.user, req.scoped.class, req.valid.body), 201);
}

export async function update(req, res) {
  sendData(res, await assignmentService.updateAssignment(req.scoped.class, req.valid.body));
}

export async function submit(req, res) {
  sendData(res, await assignmentService.submitWork(req.user, req.valid.params.id, req.file), 201);
}

export async function submissions(req, res) {
  sendData(res, await assignmentService.listSubmissions(req.user, req.valid.params.id));
}

export async function download(req, res) {
  await assignmentService.downloadSubmission(req.user, req.valid.params.id, res);
}

export async function grade(req, res) {
  sendData(res, await assignmentService.gradeSubmission(req.user, req.valid.params.id, req.valid.body, requestContext(req)));
}

export async function release(req, res) {
  sendData(res, await assignmentService.releaseMarks(req.user, req.valid.params.id, requestContext(req)));
}
