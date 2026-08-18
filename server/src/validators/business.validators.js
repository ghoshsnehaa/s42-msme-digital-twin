// ─────────────────────────────────────────────────────────────
//  src/validators/business.validators.js
//  Zod validation schemas for Business entity requests.
// ─────────────────────────────────────────────────────────────
const { z } = require('zod');

const SECTORS = [
  'MANUFACTURING',
  'TRADING',
  'SERVICES',
  'AGRICULTURE',
  'CONSTRUCTION',
  'RETAIL',
  'HOSPITALITY',
  'HEALTHCARE',
  'EDUCATION',
  'TECHNOLOGY',
  'OTHER',
];

// Helper for optional string fields — preserves undefined when omitted, transforms empty strings to null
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

const websiteSchema = z
  .union([z.string().trim(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val.length === 0) return null;
    return val;
  })
  .refine(
    (val) => {
      if (!val) return true;
      try {
        new URL(val);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid URL (e.g. https://example.com)' },
  );

const createBusinessSchema = z.object({
  name: z
    .string({ required_error: 'Business name is required' })
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(150, 'Business name must be at most 150 characters'),

  gstin: optionalString(15),
  pan: optionalString(10),

  sector: z
    .enum(SECTORS, {
      errorMap: () => ({
        message: `Sector must be one of: ${SECTORS.join(', ')}`,
      }),
    })
    .default('OTHER'),

  addressLine1: optionalString(200),
  addressLine2: optionalString(200),
  city: optionalString(100),
  state: optionalString(100),
  pincode: optionalString(10),
  website: websiteSchema,
  description: optionalString(500),
});

const updateBusinessSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters')
      .max(150, 'Business name must be at most 150 characters')
      .optional(),
    gstin: optionalString(15),
    pan: optionalString(10),
    sector: z
      .enum(SECTORS, {
        errorMap: () => ({
          message: `Sector must be one of: ${SECTORS.join(', ')}`,
        }),
      })
      .optional(),
    addressLine1: optionalString(200),
    addressLine2: optionalString(200),
    city: optionalString(100),
    state: optionalString(100),
    pincode: optionalString(10),
    website: websiteSchema,
    description: optionalString(500),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Update body cannot be empty',
  });

module.exports = { createBusinessSchema, updateBusinessSchema, SECTORS };
