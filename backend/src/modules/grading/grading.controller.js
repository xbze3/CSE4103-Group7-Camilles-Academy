import { requestContext, sendData } from '../../lib/http.js';
import * as attemptService from '../assessments/attempt.service.js';
import * as gradingService from './grading.service.js';

export async function queue(req, res) {
  sendData(res, await gradingService.markingQueue(req.user));
}

/** Answers with the attempt as the teacher now sees it, marks included. */
export async function markAttempt(req, res) {
  const { id } = req.valid.params;
  await gradingService.markAttempt(req.user, id, req.valid.body, requestContext(req));
  sendData(res, await attemptService.getAttempt(req.user, id));
}

export async function publish(req, res) {
  const body = req.valid.body;
  const context = requestContext(req);
  const result =
    'assessmentId' in body
      ? await gradingService.publishTestResults(req.user, body.assessmentId, context)
      : await gradingService.publishManualResults(req.user, body.classId, body.title, context);
  sendData(res, result);
}

export async function gradebook(req, res) {
  sendData(res, await gradingService.gradebook(req.scoped.class.id));
}

export async function createManual(req, res) {
  sendData(res, await gradingService.createManualGrade(req.user, req.scoped.class, req.valid.body, requestContext(req)), 201);
}

export async function update(req, res) {
  const { id } = req.valid.params;
  sendData(res, await gradingService.updateGrade(req.user, id, req.valid.body, requestContext(req)));
}

export async function mine(req, res) {
  sendData(res, await gradingService.releasedResults(req.user.id));
}

export async function forStudent(req, res) {
  sendData(res, await gradingService.releasedResults(req.valid.params.studentId));
}
