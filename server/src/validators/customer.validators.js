// ─────────────────────────────────────────────────────────────
//  src/validators/customer.validators.js
//  Zod schemas for Customer CRUD.
//  Fields match the Prisma Customer model exactly.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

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

const emailSchema = z
  .union([z.string().trim().email('Must be a valid email address'), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val.length === 0) return null;
    return val;
  });

const createCustomerSchema = z.object({
  businessId: z
    .string({ required_error: 'businessId is required' })
    .min(1, 'businessId is required'),

  name: z
    .string({ required_error: 'Customer name is required' })
    .trim()
    .min(1, 'Customer name is required')
    .max(200, 'Customer name must be at most 200 characters'),

  gstin: optionalString(15),
  pan: optionalString(10),
  industry: optionalString(100),

  contactName: optionalString(200),
  contactEmail: emailSchema,
  contactPhone: optionalString(20),

  paymentTermsDays: z
    .number({ invalid_type_error: 'paymentTermsDays must be a number' })
    .int('paymentTermsDays must be an integer')
    .min(0, 'paymentTermsDays must be non-negative')
    .max(365, 'paymentTermsDays must be at most 365')
    .optional()
    .default(30),

  creditLimit: z
    .union([z.number(), z.string(), z.bigint(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === null) return null;
      try {
        return BigInt(val);
      } catch {
        return null;
      }
    })
    .optional(),

  isActive: z.boolean().optional().default(true),
});

const updateCustomerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Customer name is required')
      .max(200, 'Customer name must be at most 200 characters')
      .optional(),

    gstin: optionalString(15),
    pan: optionalString(10),
    industry: optionalString(100),

    contactName: optionalString(200),
    contactEmail: emailSchema,
    contactPhone: optionalString(20),

    paymentTermsDays: z
      .number({ invalid_type_error: 'paymentTermsDays must be a number' })
      .int('paymentTermsDays must be an integer')
      .min(0, 'paymentTermsDays must be non-negative')
      .max(365, 'paymentTermsDays must be at most 365')
      .optional(),

    creditLimit: z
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
      .optional(),

    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Update body cannot be empty',
  });

module.exports = {
  createCustomerSchema,
  updateCustomerSchema,
};
