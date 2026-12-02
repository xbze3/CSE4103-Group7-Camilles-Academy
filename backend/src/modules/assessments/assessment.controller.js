import { requestContext, sendData } from '../../lib/http.js';
import * as assessmentService from './assessment.service.js';
import * as attemptService from './attempt.service.js';

export async function create(req, res) {
  sendData(res, await assessmentService.createAssessment(req.valid.body, requestContext(req)), 201);
}

export async function get(req, res) {
  sendData(res, await assessmentService.getAssessment(req.user, req.valid.params.id));
}

export async function update(req, res) {
  const { id } = req.valid.params;
  sendData(res, await assessmentService.updateAssessment(req.user, id, req.valid.body, requestContext(req)));
}

export async function publish(req, res) {
  const { id } = req.valid.params;
  sendData(res, await assessmentService.publishAssessment(req.user, id, req.valid.body, requestContext(req)));
}

export async function close(req, res) {
  sendData(res, await assessmentService.closeAssessment(req.user, req.valid.params.id, requestContext(req)));
}

export async function listForClass(req, res) {
  sendData(res, await assessmentService.listClassAssessments(req.scoped.class.id, req.valid.query));
}

export async function listMine(req, res) {
  sendData(res, await assessmentService.listMyAssessments(req.user, req.valid.query));
}

export async function startAttempt(req, res) {
  const { attempt, created } = await attemptService.startAttempt(req.user, req.valid.params.id);
  sendData(res, attempt, created ? 201 : 200);
}

export async function getAttempt(req, res) {
  sendData(res, await attemptService.getAttempt(req.user, req.valid.params.id));
}

export async function saveResponses(req, res) {
  const { id } = req.valid.params;
  sendData(res, await attemptService.saveResponses(req.user, id, req.valid.body.responses));
}

export async function submitAttempt(req, res) {
  sendData(res, await attemptService.submitAttempt(req.user, req.valid.params.id));
}

export async function grantException(req, res) {
  const { id } = req.valid.params;
  sendData(res, await attemptService.grantException(req.user, id, req.valid.body, requestContext(req)));
}

export async function results(req, res) {
  sendData(res, await attemptService.listResults(req.user, req.valid.params.id));
}
