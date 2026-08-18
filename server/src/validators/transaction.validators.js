// ─────────────────────────────────────────────────────────────
//  src/validators/transaction.validators.js
//  Zod schemas for Transaction CRUD.
//  Fields match the Prisma Transaction model exactly.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

const TRANSACTION_DIRECTIONS = ['INFLOW', 'OUTFLOW'];

const TRANSACTION_CATEGORIES = [
  // Inflows
  'INVOICE_RECEIPT',
  'LOAN_DISBURSEMENT',
  'INVESTMENT_INCOME',
  'ADVANCE_RECEIVED',
  'GRANT_SUBSIDY',
  'OTHER_INCOME',
  // Outflows
  'INVOICE_PAYMENT',
  'SALARY_WAGES',
  'RENT_LEASE',
  'UTILITIES',
  'RAW_MATERIAL',
  'LOGISTICS',
  'LOAN_REPAYMENT',
  'TAX_PAYMENT',
  'INSURANCE',
  'MARKETING',
  'PROFESSIONAL_FEES',
  'ADVANCE_PAID',
  'OTHER_EXPENSE',
];

const optionalString = (maxLen) =>
  z
    .union([
      z.string().trim().max(maxLen, `Maximum ${maxLen} characters allowed`),
      z.null(),
      z.undefined(),
    ])
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null || val.length === 0) return null;
      return val;
    });

const createTransactionSchema = z.object({
  businessId: z
    .string({ required_error: 'businessId is required' })
    .min(1, 'businessId is required'),

  direction: z.enum(TRANSACTION_DIRECTIONS, {
    errorMap: () => ({
      message: `direction must be one of: ${TRANSACTION_DIRECTIONS.join(', ')}`,
    }),
  }),

  category: z.enum(TRANSACTION_CATEGORIES, {
    errorMap: () => ({
      message: `category must be one of: ${TRANSACTION_CATEGORIES.join(', ')}`,
    }),
  }),

  amountPaise: z
    .union([z.number(), z.string(), z.bigint()], {
      required_error: 'amountPaise is required',
    })
    .transform((val) => {
      try {
        return BigInt(val);
      } catch {
        return null;
      }
    })
    .refine((val) => val !== null && val > 0n, {
      message: 'amountPaise must be a positive integer greater than zero',
    }),

  transactionDate: z.coerce.date({
    required_error: 'transactionDate is required',
    invalid_type_error: 'transactionDate must be a valid date',
  }),

  description: optionalString(500),
  reference: optionalString(100),
  source: optionalString(50).default('manual'),
});

module.exports = {
  createTransactionSchema,
  TRANSACTION_DIRECTIONS,
  TRANSACTION_CATEGORIES,
};
