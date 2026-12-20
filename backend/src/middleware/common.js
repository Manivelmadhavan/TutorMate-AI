const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const validate = (schema, source = 'body') => (req, res, next) => {
  const parsed = schema.safeParse(req[source]);
  if (!parsed.success) {
    return next(
      new ApiError(
        400,
        'Validation failed',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
      )
    );
  }
  req[source] = parsed.data;
  next();
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ message: 'Validation failed', details: err.issues });
  }
  if (err.code === 'P2002') {
    return res.status(409).json({ message: 'A record with the same unique value already exists', fields: err.meta?.target });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File is too large (max 5 MB)' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ message: 'Record not found' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 ? 'Internal server error' : err.message,
    details: err.details,
  });
};

const notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

module.exports = { asyncHandler, validate, errorHandler, notFound };
