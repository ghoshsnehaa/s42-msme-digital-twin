// ─────────────────────────────────────────────────────────────
//  src/validators/auth.validators.js
//  Zod schemas for authentication request bodies.
//  These schemas are consumed by the validate() middleware factory.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

// ── Password policy ───────────────────────────────────────────
// Enforced at the Zod layer so the same rules apply everywhere.
// The policy is:
//   • At least 8 characters (brute-force resistance)
//   • At most 128 characters (bcrypt input limit is 72 bytes — a long
//     password is truncated, but we cap at 128 to prevent DoS via bcrypt)
//   • At least one uppercase letter
//   • At least one lowercase letter
//   • At least one digit
//   • At least one special character (non-alphanumeric)
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters'),

  email: z
    .string({ required_error: 'Email is required' })
    .email('Invalid email address')
    .trim()
    .transform((v) => v.toLowerCase()),

  // Phone is optional — MSME owners may not have one at registration time
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),

  password: passwordSchema,
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('Invalid email address')
    .trim()
    .transform((v) => v.toLowerCase()),

  // Minimal validation — wrong password is caught by bcrypt compare,
  // not by Zod. We only reject an empty/missing password here.
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

module.exports = { registerSchema, loginSchema };
