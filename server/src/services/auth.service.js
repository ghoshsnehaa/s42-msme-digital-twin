// ─────────────────────────────────────────────────────────────
//  src/services/auth.service.js
//  Authentication business logic.
//
//  SECURITY NOTES:
//  • Passwords are hashed with bcrypt (SALT_ROUNDS = 12).
//    12 rounds ≈ 250ms on modern hardware — strong enough to slow
//    offline brute-force attacks while remaining acceptable for login UX.
//  • On login, bcrypt.compare() runs even when the email is not found
//    (constant-time path) to prevent timing-based email enumeration.
//  • passwordHash is NEVER included in any returned object.
//  • Role is always forced to MSME_OWNER at registration —
//    the client cannot escalate privileges via the request body.
// ─────────────────────────────────────────────────────────────
const bcrypt = require('bcryptjs');
const prisma = require('../config/database');
const logger = require('../utils/logger');

const SALT_ROUNDS = 12;

// A valid 60-character bcrypt cost-12 hash used in the dummy compare path.
// This ensures bcrypt.compare() performs the full key-expansion loop
// even when an email is not found, preventing timing-based email enumeration.
const DUMMY_HASH =
  '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW';

// ── Helpers ───────────────────────────────────────────────────

/**
 * Returns a safe user object with passwordHash stripped out.
 * Call this before returning ANY user data from this service.
 */
const sanitizeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone ?? null,
  role: user.role,
  createdAt: user.createdAt,
});

// ── Service methods ───────────────────────────────────────────

/**
 * Register a new MSME owner.
 * Throws 409 if email is already taken.
 */
const registerUser = async ({ name, email, phone, password }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const err = new Error('An account with this email already exists');
    err.statusCode = 409;
    err.isOperational = true;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name,
        email,          // already normalized to lowercase by Zod
        phone: phone ?? null,
        passwordHash,
        role: 'MSME_OWNER', // Force role — clients cannot self-assign ADMIN
      },
    });
  } catch (err) {
    // Handle database-level unique constraint race conditions (P2002)
    if (err.code === 'P2002') {
      const conflictErr = new Error('An account with this email already exists');
      conflictErr.statusCode = 409;
      conflictErr.isOperational = true;
      throw conflictErr;
    }
    throw err;
  }

  logger.info(`[Auth] New user registered: ${user.id}`);

  return sanitizeUser(user);
};

/**
 * Authenticate a user by email + password.
 * Returns a safe user object on success.
 * Throws 401 with a GENERIC message on any failure
 * (wrong email OR wrong password → same error to prevent enumeration).
 */
const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email } });

  // Always run bcrypt.compare — even when the user doesn't exist —
  // to keep the response time constant and prevent email enumeration.
  const hashToCompare = user ? user.passwordHash : DUMMY_HASH;
  const isValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !isValid) {
    // Deliberately generic — do not reveal whether the email exists.
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    err.isOperational = true;
    throw err;
  }

  logger.info(`[Auth] User logged in: ${user.id}`);

  return sanitizeUser(user);
};

/**
 * Fetch a user by their ID (used by GET /me after JWT verification).
 * Throws 404 if the user no longer exists (e.g. deleted after token issued).
 */
const getUserById = async (id) => {
  const user = await prisma.user.findUnique({ where: { id } });

  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  return sanitizeUser(user);
};

module.exports = { registerUser, loginUser, getUserById };
