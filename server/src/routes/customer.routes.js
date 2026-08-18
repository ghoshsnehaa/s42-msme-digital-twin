// ─────────────────────────────────────────────────────────────
//  src/routes/customer.routes.js
//  Authenticated routes for Customer management.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const customerController = require('../controllers/customer.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  createCustomerSchema,
  updateCustomerSchema,
} = require('../validators/customer.validators');

const router = Router();

// All customer routes require authentication
router.use(authenticate);

// GET /api/v1/customers?businessId=xxx — List customers for a business
router.get('/', customerController.list);

// POST /api/v1/customers — Create new customer
router.post('/', validate({ body: createCustomerSchema }), customerController.create);

// GET /api/v1/customers/:id — Get specific customer by ID
router.get('/:id', customerController.getById);

// PATCH /api/v1/customers/:id — Update specific customer
router.patch('/:id', validate({ body: updateCustomerSchema }), customerController.update);

module.exports = router;
