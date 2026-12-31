import type { NextFunction, Request, Response } from 'express';
import { ZodError, z } from 'zod';
import { HttpError } from './errorHandler.js';

type RequestSchemas = {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
};

export type ValidatedRequestData<T extends RequestSchemas> = {
  body: T['body'] extends z.ZodType ? z.infer<T['body']> : unknown;
  query: T['query'] extends z.ZodType ? z.infer<T['query']> : unknown;
  params: T['params'] extends z.ZodType ? z.infer<T['params']> : unknown;
};

export function getValidated<T extends RequestSchemas>(res: Response): ValidatedRequestData<T> {
  return (res.locals.validated ?? {}) as ValidatedRequestData<T>;
}

export function validate<T extends RequestSchemas>(schemas: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated: Record<string, unknown> = {};

      if (schemas.body) {
        const parsedBody = schemas.body.parse(req.body);
        req.body = parsedBody;
        validated.body = parsedBody;
      }
      if (schemas.query) {
        validated.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        validated.params = schemas.params.parse(req.params);
      }

      res.locals.validated = validated;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        // Return field/form messages only; never echo submitted input values.
        next(new HttpError(400, 'Validation failed', z.flattenError(err), 'VALIDATION_FAILED'));
        return;
      }
      next(err);
    }
  };
}
