// ─────────────────────────────────────────────────────────────
//  src/validators/cashflow.validators.js
//  Zod schemas for Cash Flow Digital Twin engine endpoints.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

const cashFlowQuerySchema = z.object({
  businessId: z.string().optional(),
  asOfDate: z.coerce.date().optional(),
});

const createSnapshotSchema = z.object({
  businessId: z.string().optional(),
  asOfDate: z.coerce.date().optional(),
});

module.exports = {
  cashFlowQuerySchema,
  createSnapshotSchema,
};
