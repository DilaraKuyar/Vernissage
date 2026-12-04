// Zod validation middleware for request body, query, and params
import { ApiError } from '../utils/ApiError.js';

export function validate(schema, target = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', details));
    }

    if (target === 'body') {
      req.body = result.data;
    } else {
      req.validated = { ...(req.validated || {}), [target]: result.data };
    }

    next();
  };
}
