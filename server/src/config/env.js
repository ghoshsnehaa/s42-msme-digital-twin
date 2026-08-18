// ─────────────────────────────────────────────────────────────
//  src/config/env.js
//  Validates all required environment variables at startup
//  using Zod. The server will refuse to start if any are missing.
// ─────────────────────────────────────────────────────────────
require('dotenv').config();
const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  PORT: z
    .string()
    .default('5000')
    .transform(Number)
    .pipe(z.number().int().positive()),

  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required'),

  CLIENT_ORIGIN: z
    .string()
    .url('CLIENT_ORIGIN must be a valid URL')
    .default('http://localhost:5173'),

  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters'),

  JWT_EXPIRES_IN: z
    .string()
    .default('7d'),

  API_VERSION: z
    .string()
    .default('v1'),
});

const _parsed = envSchema.safeParse(process.env);

if (!_parsed.success) {
  console.error('\n❌  Invalid environment variables:\n');
  _parsed.error.issues.forEach((issue) => {
    console.error(`   • ${issue.path.join('.')} — ${issue.message}`);
  });
  console.error('\n   Check your .env file against .env.example\n');
  process.exit(1);
}

const env = _parsed.data;

module.exports = { env };
