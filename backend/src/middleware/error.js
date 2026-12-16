import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { isProd } from '../config/env.js';

export const notFound = (req, _res, next) => next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

export function errorHandler(err, req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err instanceof ZodError) {
    status = 400; message = 'Validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err.code === 11000) {
    status = 409; message = 'Resource already exists';
  } else if (err.name === 'CastError') {
    status = 400; message = 'Invalid identifier';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; message = 'Malformed JSON body';
  }

  if (status >= 500) {
    logger.error({ err, path: req.path }, 'Unhandled error');
    if (isProd) message = 'Internal server error';
  }
  res.status(status).json({ success: false, message, ...(details && { details }) });
}
