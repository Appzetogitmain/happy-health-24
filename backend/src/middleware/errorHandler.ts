import type { NextFunction, Request, Response } from 'express';
import { getRequestId, redactForLog } from './requestContext.js';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'MALFORMED_JSON'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'STALE_VERSION'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'NOT_CONFIGURED'
  | 'INTERNAL_ERROR';

const DEFAULT_CODE_BY_STATUS: Record<number, ErrorCode> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
  501: 'NOT_CONFIGURED',
  503: 'UNAVAILABLE',
};

export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown, code?: ErrorCode) {
    super(message);
    this.statusCode = statusCode;
    this.code = code ?? DEFAULT_CODE_BY_STATUS[statusCode] ?? 'INTERNAL_ERROR';
    this.details = details;
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`, undefined, 'NOT_FOUND'));
}

function isMalformedJsonError(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status?: unknown }).status === 400 &&
    'body' in err
  );
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

function isMongooseCastError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: unknown }).name === 'CastError'
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = getRequestId(res);

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      requestId,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (isMalformedJsonError(err)) {
    res.status(400).json({
      error: 'Malformed JSON request body',
      code: 'MALFORMED_JSON' satisfies ErrorCode,
      requestId,
    });
    return;
  }

  if (isMongooseCastError(err)) {
    res.status(400).json({
      error: 'Invalid resource identifier',
      code: 'BAD_REQUEST' satisfies ErrorCode,
      requestId,
    });
    return;
  }

  if (isMongoDuplicateKeyError(err)) {
    res.status(409).json({
      error: 'Resource already exists',
      code: 'CONFLICT' satisfies ErrorCode,
      requestId,
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  const isProd = process.env.NODE_ENV === 'production';
  if (process.env.NODE_ENV !== 'test') {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        requestId,
        msg: 'Unhandled error',
        error: redactForLog(err instanceof Error ? { name: err.name, message: err.message } : message),
      }),
    );
  }

  res.status(500).json({
    error: isProd ? 'Internal server error' : message,
    code: 'INTERNAL_ERROR' satisfies ErrorCode,
    requestId,
  });
}
