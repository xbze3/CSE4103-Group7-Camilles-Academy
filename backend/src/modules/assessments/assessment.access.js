import { NotFoundError, ScopeDeniedError } from '../../lib/errors.js';
import { canAccessClass } from '../access/scope.service.js';
import * as classModel from '../classes/class.model.js';
import * as assessmentModel from './assessment.model.js';

/**
 * Loads a test for its class teacher or the class's campus administrators. A test in
 * another teacher's class answers 404, like one that does not exist.
 */
export async function loadForTeacher(actor, testId, conn, { forUpdate = false } = {}) {
  const test = await assessmentModel.findRawById(testId, conn, { forUpdate });
  if (!test) throw new NotFoundError('Assessment');
  if (!(await canAccessClass(actor, test.class_id, 'teach', conn))) throw new ScopeDeniedError('Assessment');
  const cls = await classModel.findRawById(test.class_id, conn);
  return { test, cls };
}
