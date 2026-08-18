// ─────────────────────────────────────────────────────────────
//  src/routes/invoice.routes.js
//  Authenticated routes for Invoice management.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const invoiceController = require('../controllers/invoice.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  createInvoiceSchema,
  updateInvoiceSchema,
} = require('../validators/invoice.validators');

const router = Router();

// All invoice routes require authentication
router.use(authenticate);

// GET /api/v1/invoices?businessId=xxx — List invoices for a business
router.get('/', invoiceController.list);

// POST /api/v1/invoices — Create new invoice
router.post('/', validate({ body: createInvoiceSchema }), invoiceController.create);

// GET /api/v1/invoices/:id — Get specific invoice by ID
router.get('/:id', invoiceController.getById);

// PATCH /api/v1/invoices/:id — Update specific invoice
router.patch('/:id', validate({ body: updateInvoiceSchema }), invoiceController.update);

module.exports = router;
