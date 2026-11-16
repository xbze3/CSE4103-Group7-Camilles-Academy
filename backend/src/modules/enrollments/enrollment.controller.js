import { requestContext, sendData, sendPage } from '../../lib/http.js';
import * as enrollmentService from './enrollment.service.js';

export async function create(req, res) {
  const result = await enrollmentService.enrollStudents(req.user, req.valid.body, requestContext(req));
  sendData(res, result, result.enrolled.length > 0 ? 201 : 200);
}

export async function list(req, res) {
  sendPage(res, await enrollmentService.listEnrollments(req.user, req.valid.query));
}

export async function get(req, res) {
  sendData(res, await enrollmentService.getEnrollment(req.user, req.valid.params.id));
}

export async function update(req, res) {
  sendData(
    res,
    await enrollmentService.updateEnrollmentStatus(req.user, req.valid.params.id, req.valid.body, requestContext(req)),
  );
}
