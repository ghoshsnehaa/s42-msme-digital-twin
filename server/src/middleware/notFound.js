// ─────────────────────────────────────────────────────────────
//  src/middleware/notFound.js
//  Catches all requests that didn't match any route and
//  returns a clean 404 JSON response.
// ─────────────────────────────────────────────────────────────

const notFound = (req, res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  err.isOperational = true;
  next(err);
};

module.exports = notFound;
