// ─────────────────────────────────────────────────────────────
//  src/middleware/validate.js
//  Zod-based request validation middleware factory.
//  Usage:
//    router.post('/path', validate({ body: myZodSchema }), controller)
// ─────────────────────────────────────────────────────────────

/**
 * Creates an Express middleware that validates req parts against
 * Zod schemas.  Validated & coerced data is written back to the
 * request object so controllers always receive clean data.
 *
 * @param {{ body?: ZodSchema, params?: ZodSchema, query?: ZodSchema }} schemas
 */
const validate = (schemas) => (req, res, next) => {
  const errors = [];

  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        errors.push({
          field: `${part}.${issue.path.join('.')}`,
          message: issue.message,
        });
      });
    } else {
      // Overwrite with parsed (and coerced) data
      req[part] = result.data;
    }
  }

  if (errors.length > 0) {
    const err = new Error('Validation failed');
    err.statusCode = 422;
    err.isOperational = true;
    err.details = errors;

    return res.status(422).json({
      success: false,
      error: {
        message: 'Validation failed',
        details: errors,
      },
    });
  }

  next();
};

module.exports = validate;
