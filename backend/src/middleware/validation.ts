import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ValidationError } from '../utils/errors.js';

/**
 * Validation middleware factory
 */
export function validateRequest(schemas: {
  body?: z.ZodSchema;
  query?: z.ZodSchema;
  params?: z.ZodSchema;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate request body
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }

      // Validate query parameters
      if (schemas.query) {
        const validatedQuery = schemas.query.parse(req.query);
        Object.assign(req.query, validatedQuery);
      }

      // Validate URL parameters
      if (schemas.params) {
        const validatedParams = schemas.params.parse(req.params);
        Object.assign(req.params, validatedParams);
      }

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const message = error.issues
          .map((err: z.ZodIssue) => `${err.path.join('.')}: ${err.message}`)
          .join(', ');

        next(new ValidationError(`Validation failed: ${message}`));
      } else {
        next(error);
      }
    }
  };
}
