/**
 * Every error the API returns has the same shape:
 *   { "error": { "code": "NOT_FOUND", "message": "...", "details": [...], "requestId": "..." } }
 * Services throw these classes; the error handler turns them into responses.
 */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(details, message = 'The request contains invalid data.') {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class BadRequestError extends AppError {
  constructor(code, message, details) {
    super(400, code, message, details);
  }
}

export class UnauthenticatedError extends AppError {
  constructor(code = 'UNAUTHENTICATED', message = 'You need to sign in to continue.') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Record') {
    super(404, 'NOT_FOUND', `${resource} not found.`);
  }
}

/**
 * Thrown when a record exists but lies outside the caller's scope (another campus, a class
 * they do not teach, a child they are not linked to). It is reported exactly like a missing
 * record so that changing an identifier in a request reveals nothing, and it is audited.
 */
export class ScopeDeniedError extends NotFoundError {
  constructor(resource = 'Record') {
    super(resource);
    this.resource = resource;
  }
}

export class ConflictError extends AppError {
  constructor(code, message, details) {
    super(409, code, message, details);
  }
}

export class NotImplementedError extends AppError {
  constructor(owner, area) {
    super(501, 'NOT_IMPLEMENTED', `${area} is not implemented yet (owned by ${owner}).`);
  }
}
