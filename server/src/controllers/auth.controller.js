// ─────────────────────────────────────────────────────────────
//  src/controllers/auth.controller.js
//  Thin HTTP layer for auth endpoints.
//  All business logic lives in src/services/auth.service.js.
//
//  JWT LOGOUT POLICY:
//  This implementation uses stateless JWTs.  Logout is therefore
//  a CLIENT-SIDE operation — the frontend removes the token from
//  storage.  The token remains cryptographically valid until its
//  expiry window passes on the server.
//
//  This is explicitly documented here rather than pretending a
//  server-side logout endpoint invalidates the token.
//
//  If token revocation is required in a future milestone, add a
//  server-side token blocklist (Redis or DB table) and check it
//  inside the authenticate middleware.
// ─────────────────────────────────────────────────────────────
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const authService = require('../services/auth.service');

// ── POST /api/v1/auth/register ────────────────────────────────
const register = async (req, res, next) => {
  try {
    // req.body has already been validated and transformed by Zod
    const user = await authService.registerUser(req.body);

    return res.status(201).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/v1/auth/login ───────────────────────────────────
const login = async (req, res, next) => {
  try {
    const user = await authService.loginUser(req.body);

    // JWT payload contains ONLY non-sensitive identity claims.
    // Do not put email, name, phone, or any PII into the token —
    // these are fetched from the DB via GET /me when needed.
    const token = jwt.sign(
      { sub: user.id, role: user.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN },
    );

    return res.status(200).json({
      success: true,
      data: { token, user },
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/v1/auth/me ───────────────────────────────────────
// Protected by authenticate middleware — req.user is already verified.
const getMe = async (req, res, next) => {
  try {
    // Fetch fresh user data from DB — do not trust JWT payload for
    // profile fields (user could have updated name/email since token issue).
    const user = await authService.getUserById(req.user.id);

    return res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe };
