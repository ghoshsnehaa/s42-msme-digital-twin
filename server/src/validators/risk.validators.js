// ─────────────────────────────────────────────────────────────
//  src/validators/risk.validators.js
//  Zod validation schemas for Risk & Stress Scenario endpoints.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

const riskQuerySchema = z.object({
  businessId: z.string().optional(),
  asOfDate: z.coerce.date().optional(),
});

const stressQuerySchema = z.object({
  businessId: z.string().optional(),
  asOfDate: z.coerce.date().optional(),
});

module.exports = {
  riskQuerySchema,
  stressQuerySchema,
};
