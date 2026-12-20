import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, NotFoundError } from './errors.js';

/** Finds a MySQL error code (e.g. ER_DUP_ENTRY) on the error or one of its causes; Drizzle wraps driver errors. */
function mysqlErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    const { code, sqlState } = current as { code?: unknown; sqlState?: unknown };
    if (typeof code === 'string' && typeof sqlState === 'string') return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export const notFoundHandler: RequestHandler = (req) => {
  throw new NotFoundError(`Route ${req.method} ${req.path}`);
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request contains invalid data',
        details: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) },
    });
    return;
  }

  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
    return;
  }

  const dbCode = mysqlErrorCode(error);
  if (dbCode === 'ER_DUP_ENTRY') {
    res.status(409).json({ error: { code: 'CONFLICT', message: 'A record with the same unique value already exists' } });
    return;
  }
  if (dbCode === 'ER_ROW_IS_REFERENCED_2' || dbCode === 'ER_NO_REFERENCED_ROW_2') {
    res.status(409).json({
      error: { code: 'IN_USE', message: 'This record is linked to other records and cannot be changed or removed' },
    });
    return;
  }

  console.error(error);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};
