// ─────────────────────────────────────────────────────────────
//  src/validators/invoice.validators.js
//  Zod schemas for Invoice CRUD.
//  Fields match the Prisma Invoice model exactly.
//
//  BIGINT HANDLING:
//  amountPaise, taxPaise, paidPaise are BigInt in Prisma.
//  The validator accepts number | string | bigint and coerces
//  to BigInt via transform. This allows the frontend to send
//  either a number (for values within JS safe-integer range)
//  or a string (for very large values).
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

// ── Enums matching schema.prisma exactly ──────────────────────
const INVOICE_TYPES = ['RECEIVABLE', 'PAYABLE'];

const INVOICE_STATUSES = [
  'DRAFT',
  'ISSUED',
  'PARTIALLY_PAID',
  'PAID',
  'OVERDUE',
  'CANCELLED',
  'DISPUTED',
  'WRITTEN_OFF',
];

// ── BigInt coercion helper ────────────────────────────────────
const bigintField = (fieldName, { required = true, allowNegative = false } = {}) => {
  const base = z
    .union([z.number(), z.string(), z.bigint()])
    .transform((val) => {
      try {
        return BigInt(val);
      } catch {
        return null;
      }
    })
    .refine((val) => val !== null, {
      message: `${fieldName} must be a valid integer`,
    });

  const withSign = allowNegative
    ? base
    : base.refine((val) => val === null || val >= 0n, {
        message: `${fieldName} must be non-negative`,
      });

  return required ? withSign : withSign.optional();
};

// Optional BigInt (for updates)
const optionalBigintField = (fieldName) => {
  return z
    .union([z.number(), z.string(), z.bigint(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      try {
        return BigInt(val);
      } catch {
        return undefined;
      }
    })
    .optional();
};

// Helper: optional trimmed string or null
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

// ── Date coercion helper ──────────────────────────────────────
const dateField = (fieldName) =>
  z.coerce.date({
    required_error: `${fieldName} is required`,
    invalid_type_error: `${fieldName} must be a valid date`,
  });

const optionalDateField = (fieldName) =>
  z.coerce
    .date({ invalid_type_error: `${fieldName} must be a valid date` })
    .optional();

// ── Create Invoice Schema ─────────────────────────────────────
const createInvoiceSchema = z.object({
  businessId: z
    .string({ required_error: 'businessId is required' })
    .min(1, 'businessId is required'),

  invoiceNumber: z
    .string({ required_error: 'invoiceNumber is required' })
    .trim()
    .min(1, 'invoiceNumber is required')
    .max(50, 'invoiceNumber must be at most 50 characters'),

  customerId: z
    .string()
    .min(1, 'customerId must not be empty')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),

  type: z.enum(INVOICE_TYPES, {
    errorMap: () => ({
      message: `type must be one of: ${INVOICE_TYPES.join(', ')}`,
    }),
  }),

  status: z
    .enum(INVOICE_STATUSES, {
      errorMap: () => ({
        message: `status must be one of: ${INVOICE_STATUSES.join(', ')}`,
      }),
    })
    .optional()
    .default('DRAFT'),

  amountPaise: bigintField('amountPaise'),
  taxPaise: bigintField('taxPaise').optional().default(0n),
  paidPaise: bigintField('paidPaise').optional().default(0n),

  invoiceDate: dateField('invoiceDate'),
  dueDate: dateField('dueDate'),

  description: optionalString(500),

  tags: z
    .array(z.string().trim().max(50))
    .optional()
    .default([]),
});

// ── Update Invoice Schema ─────────────────────────────────────
const updateInvoiceSchema = z
  .object({
    invoiceNumber: z
      .string()
      .trim()
      .min(1, 'invoiceNumber must not be empty')
      .max(50, 'invoiceNumber must be at most 50 characters')
      .optional(),

    customerId: z
      .string()
      .min(1, 'customerId must not be empty')
      .optional()
      .nullable()
      .transform((val) => {
        if (val === undefined) return undefined;
        if (val === null || val.length === 0) return null;
        return val;
      }),

    type: z
      .enum(INVOICE_TYPES, {
        errorMap: () => ({
          message: `type must be one of: ${INVOICE_TYPES.join(', ')}`,
        }),
      })
      .optional(),

    status: z
      .enum(INVOICE_STATUSES, {
        errorMap: () => ({
          message: `status must be one of: ${INVOICE_STATUSES.join(', ')}`,
        }),
      })
      .optional(),

    amountPaise: optionalBigintField('amountPaise'),
    taxPaise: optionalBigintField('taxPaise'),
    paidPaise: optionalBigintField('paidPaise'),

    invoiceDate: optionalDateField('invoiceDate'),
    dueDate: optionalDateField('dueDate'),

    description: optionalString(500),

    tags: z.array(z.string().trim().max(50)).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Update body cannot be empty',
  });

module.exports = {
  createInvoiceSchema,
  updateInvoiceSchema,
};
