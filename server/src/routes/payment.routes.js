// ─────────────────────────────────────────────────────────────
//  src/routes/payment.routes.js
//  Authenticated routes for Payment management.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const paymentController = require('../controllers/payment.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { createPaymentSchema } = require('../validators/payment.validators');

const router = Router();

// All payment routes require authentication
router.use(authenticate);

// GET /api/v1/payments?businessId=xxx&invoiceId=yyy
router.get('/', paymentController.list);

// POST /api/v1/payments
router.post('/', validate({ body: createPaymentSchema }), paymentController.create);

// GET /api/v1/payments/:id
router.get('/:id', paymentController.getById);

module.exports = router;
