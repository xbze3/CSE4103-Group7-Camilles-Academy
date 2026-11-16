import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ConflictError, NotFoundError, ValidationError } from '../../src/lib/errors.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { validate } from '../../src/middleware/validate.js';
import { SETTING_DEFINITIONS, updateSettings } from '../../src/modules/admin/settings.service.js';
import { createClassBody } from '../../src/modules/classes/class.schemas.js';
import { createEnrollmentsBody } from '../../src/modules/enrollments/enrollment.schemas.js';
import { createUserBody, updateUserBody } from '../../src/modules/users/user.schemas.js';

function fakeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe('request schemas', () => {
  test('normalise emails and reject unknown fields', () => {
    const parsed = createUserBody.parse({ name: ' Ann ', email: ' Ann@School.TEST ', role: 'student', campusId: '2' });
    assert.deepEqual(parsed, { name: 'Ann', email: 'ann@school.test', role: 'student', campusId: 2 });
    assert.equal(createUserBody.safeParse({ ...parsed, passwordHash: 'x' }).success, false);
  });

  test('an update must change something', () => {
    assert.equal(updateUserBody.safeParse({}).success, false);
    assert.equal(updateUserBody.safeParse({ status: 'inactive' }).success, true);
    assert.equal(updateUserBody.safeParse({ status: 'deleted' }).success, false);
  });

  test('class codes are upper-cased and restricted to letters, digits and dashes', () => {
    const base = { campusId: 1, teacherId: 1, name: 'n', subject: 's', academicPeriod: 'p' };
    assert.equal(createClassBody.parse({ ...base, code: ' dia-f4-math ' }).code, 'DIA-F4-MATH');
    assert.equal(createClassBody.safeParse({ ...base, code: 'DIA F4' }).success, false);
  });

  test('bulk enrolment needs 1 to 500 numeric student ids', () => {
    assert.equal(createEnrollmentsBody.safeParse({ classId: 1, studentIds: [] }).success, false);
    assert.equal(createEnrollmentsBody.safeParse({ classId: 1, studentIds: ['1'] }).success, false);
    const many = Array.from({ length: 501 }, (_, i) => i + 1);
    assert.equal(createEnrollmentsBody.safeParse({ classId: 1, studentIds: many }).success, false);
    assert.equal(createEnrollmentsBody.safeParse({ classId: 1, studentIds: many.slice(0, 500) }).success, true);
  });
});

describe('validate middleware', () => {
  test('exposes parsed input on req.valid', () => {
    const req = { body: { name: 'A', email: 'a@b.test', role: 'parent', campusId: 1 }, params: {}, query: {} };
    validate({ body: createUserBody })(req, {}, () => {});
    assert.equal(req.valid.body.campusId, 1);
  });

  test('collects every problem with its location', () => {
    const req = { body: { role: 'x' }, params: {}, query: {} };
    assert.throws(
      () => validate({ body: createUserBody })(req, {}, () => {}),
      (error) => {
        assert.ok(error instanceof ValidationError);
        assert.ok(error.details.every((detail) => detail.location === 'body'));
        assert.ok(error.details.length >= 4);
        return true;
      },
    );
  });
});

describe('error handler', () => {
  const req = { id: 'req-1', method: 'GET', originalUrl: '/x' };

  test('renders application errors in the single error shape', async () => {
    const res = fakeResponse();
    await errorHandler(new ConflictError('EMAIL_TAKEN', 'Taken.', { field: 'email' }), req, res);
    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.body, {
      error: { code: 'EMAIL_TAKEN', message: 'Taken.', requestId: 'req-1', details: { field: 'email' } },
    });
  });

  test('hides the details of unexpected errors', async () => {
    const res = fakeResponse();
    const originalError = console.error;
    console.error = () => {};
    try {
      await errorHandler(new Error('ECONNREFUSED 10.0.0.5:3306 secret'), req, res);
    } finally {
      console.error = originalError;
    }
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.error.code, 'INTERNAL_ERROR');
    assert.doesNotMatch(JSON.stringify(res.body), /ECONNREFUSED|secret/);
  });

  test('maps a database duplicate-key error to 409', async () => {
    const res = fakeResponse();
    await errorHandler(Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }), req, res);
    assert.equal(res.statusCode, 409);
  });

  test('not-found errors name the resource', async () => {
    const res = fakeResponse();
    await errorHandler(new NotFoundError('Class'), req, res);
    assert.equal(res.body.error.message, 'Class not found.');
  });
});

describe('settings validation', () => {
  test('defaults sit inside their allowed ranges', () => {
    for (const [key, definition] of Object.entries(SETTING_DEFINITIONS)) {
      assert.ok(definition.min <= definition.default && definition.default <= definition.max, key);
    }
  });

  test('rejects out-of-range, fractional and unknown settings before touching the database', async () => {
    await assert.rejects(
      updateSettings({ sessionTimeoutMinutes: 4, defaultAttemptLimit: 1.5, theme: 1 }, { actor: { id: 1 } }),
      (error) => {
        assert.ok(error instanceof ValidationError);
        assert.deepEqual(error.details.map((detail) => detail.path).sort(), [
          'defaultAttemptLimit',
          'sessionTimeoutMinutes',
          'theme',
        ]);
        return true;
      },
    );
  });
});
