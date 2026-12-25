/**
 * Create an Error with an explicit HTTP status code.
 * @param {number} statusCode
 * @param {string} message
 * @returns {Error}
 */
function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Wrap an async Express route handler so rejected promises reach errorHandler.
 * @param {Function} fn
 * @returns {Function}
 */
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/**
 * Central JSON error-handling middleware.
 */
function errorHandler(err, req, res, _next) {
  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  const statusCode = err && err.statusCode ? err.statusCode : 500;
  const message =
    statusCode >= 500
      ? 'Internal server error'
      : (err && err.message) || 'Request failed';

  if (statusCode >= 500) {
    console.error('[Backend Error]', err);
  }
  return res.status(statusCode).json({ error: message });
}

module.exports = {
  createHttpError,
  asyncHandler,
  errorHandler,
};
