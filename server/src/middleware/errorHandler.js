// ─────────────────────────────────────────────────────────────
//  src/middleware/errorHandler.js
//  Centralised async error handler.  All errors thrown in
//  controllers/services flow through here.
// ─────────────────────────────────────────────────────────────
const logger = require('../utils/logger');

/**
 * Express error-handling middleware (4 arguments required).
 * Distinguishes between operational errors and programming bugs.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Default to 500 if the error doesn't carry a status code
  const statusCode = err.statusCode || err.status || 500;
  const isOperational = err.isOperational || statusCode < 500;

  // Log all 5xx errors; skip verbose logging for expected 4xx
  if (!isOperational) {
    logger.error(`[${req.method}] ${req.originalUrl} — ${err.message}`, {
      stack: err.stack,
      body: req.body,
    });
  } else {
    logger.warn(`[${req.method}] ${req.originalUrl} — ${err.message}`, {
      statusCode,
    });
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message: isOperational ? err.message : 'Internal Server Error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};

module.exports = errorHandler;
