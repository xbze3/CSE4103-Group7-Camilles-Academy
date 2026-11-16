import { z } from 'zod';
import { ValidationError } from '../lib/errors.js';

/**
 * Validates and normalises request input at the boundary. Parsed values replace the raw
 * ones in `req.valid.{params,query,body}`, so controllers and services only ever see data
 * that matched the schema (unknown body fields are rejected).
 */
export function validate({ params, query, body } = {}) {
  const parts = { params, query, body };
  return function validateRequest(req, _res, next) {
    const valid = {};
    const problems = [];
    for (const [part, schema] of Object.entries(parts)) {
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        valid[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          problems.push({ location: part, path: issue.path.join('.'), message: issue.message });
        }
      }
    }
    if (problems.length > 0) throw new ValidationError(problems);
    req.valid = valid;
    next();
  };
}

/** Route parameter that must be a positive integer id. */
export const idParam = z.object({ id: z.coerce.number().int().positive() });
