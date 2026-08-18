// ─────────────────────────────────────────────────────────────
//  src/routes/auth.routes.js
//  Authentication endpoints — replaces the placeholder stubs.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema } = require('../validators/auth.validators');

const router = Router();

// POST /api/v1/auth/register
// Public — validate body with Zod, then create user
router.post(
  '/register',
  validate({ body: registerSchema }),
  authController.register,
);

// POST /api/v1/auth/login
// Public — validate body, compare password, issue JWT
router.post(
  '/login',
  validate({ body: loginSchema }),
  authController.login,
);

// GET /api/v1/auth/me
// Protected — requires valid Bearer token
router.get('/me', authenticate, authController.getMe);

// NOTE: No POST /logout endpoint.
// JWT logout is a client-side operation — the frontend clears the
// token from storage.  See auth.controller.js for the full policy.

module.exports = router;
