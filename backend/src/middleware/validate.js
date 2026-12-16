import { ApiError } from '../utils/ApiError.js';

// validate({ body, query, params }) with zod schemas. Express 5: req.query is read-only, so parsed query goes to req.validatedQuery.
export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    if (schemas.query) req.validatedQuery = schemas.query.parse(req.query);
    if (schemas.params) req.validatedParams = schemas.params.parse(req.params);
    next();
  } catch (err) {
    next(err);
  }
};
export { ApiError };
