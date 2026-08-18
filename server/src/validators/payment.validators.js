// ─────────────────────────────────────────────────────────────
//  src/validators/payment.validators.js
//  Zod schemas for Payment CRUD.
//  Fields match the Prisma Payment model exactly.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

const PAYMENT_METHODS = [
  'BANK_TRANSFER',
  'UPI',
  'NEFT',
  'RTGS',
  'IMPS',
  'CHEQUE',
  'CASH',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'DEMAND_DRAFT',
  'OTHER',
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

const createPaymentSchema = z.object({
  invoiceId: z
    .string({ required_error: 'invoiceId is required' })
    .min(1, 'invoiceId is required'),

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

  paymentDate: z.coerce.date({
    required_error: 'paymentDate is required',
    invalid_type_error: 'paymentDate must be a valid date',
  }),

  paymentMethod: z
    .enum(PAYMENT_METHODS, {
      errorMap: () => ({
        message: `paymentMethod must be one of: ${PAYMENT_METHODS.join(', ')}`,
      }),
    })
    .optional()
    .default('BANK_TRANSFER'),

  reference: optionalString(100),
  notes: optionalString(500),
});

module.exports = {
  createPaymentSchema,
  PAYMENT_METHODS,
};
