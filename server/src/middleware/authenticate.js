// ─────────────────────────────────────────────────────────────
//  src/middleware/authenticate.js
//  JWT Bearer token verification middleware.
//
//  Usage:
//    router.get('/me', authenticate, controller.getMe)
//
//  On success:  attaches req.user = { id, role } and calls next()
//  On failure:  returns HTTP 401 — never calls next(err) for auth
//               failures so the error handler does not reveal internals
// ─────────────────────────────────────────────────────────────
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { message: 'Authentication required' },
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);

    // Only trust the server-signed claims — never accept id/role
    // from the request body or query string.
    req.user = {
      id: decoded.sub,
      role: decoded.role,
    };

    next();
  } catch (err) {
    // Distinguish expired tokens from tampered ones for clearer UX,
    // but do NOT leak internal error details.
    const message =
      err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';

    return res.status(401).json({
      success: false,
      error: { message },
    });
  }
};

module.exports = authenticate;
