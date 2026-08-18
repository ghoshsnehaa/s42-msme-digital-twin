// ─────────────────────────────────────────────────────────────
//  src/validators/consent.validators.js
//  Zod validation schemas for Data-Sharing Consent management.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

const CONSENT_DATA_SOURCES = [
  'MANUAL_IMPORT',
  'BANK_STATEMENT',
  'GST_PORTAL',
  'ACCOUNTING_SOFTWARE',
  'INVOICE_DATA',
  'UPI_STATEMENT',
  'OTHER',
];

const CONSENT_PURPOSES = [
  'CASH_FLOW_ANALYSIS',
  'WORKING_CAPITAL_REPORT',
  'INVOICE_RISK_ASSESSMENT',
  'DATA_EXPORT',
  'THIRD_PARTY_REVIEW',
  'OTHER',
];

const grantConsentSchema = z.object({
  businessId: z.string().optional(),
  consumerIdentifier: z.string().min(1).max(255).optional(),
  purpose: z.enum(CONSENT_PURPOSES).default('THIRD_PARTY_REVIEW'),
  dataSource: z.enum(CONSENT_DATA_SOURCES).default('INVOICE_DATA'),
  scope: z.array(z.string()).default(['all']),
  expiresAt: z.coerce.date().optional(),
});

const queryConsentSchema = z.object({
  businessId: z.string().optional(),
});

const lenderViewQuerySchema = z.object({
  consumerIdentifier: z.string().optional(),
  purpose: z.enum(CONSENT_PURPOSES).optional(),
});

module.exports = {
  grantConsentSchema,
  queryConsentSchema,
  lenderViewQuerySchema,
  CONSENT_DATA_SOURCES,
  CONSENT_PURPOSES,
};
