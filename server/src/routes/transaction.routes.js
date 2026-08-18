// ─────────────────────────────────────────────────────────────
//  src/routes/transaction.routes.js
//  Authenticated routes for Transaction management.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const transactionController = require('../controllers/transaction.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { createTransactionSchema } = require('../validators/transaction.validators');

const router = Router();

// All transaction routes require authentication
router.use(authenticate);

// GET /api/v1/transactions?businessId=xxx
router.get('/', transactionController.list);

// POST /api/v1/transactions
router.post('/', validate({ body: createTransactionSchema }), transactionController.create);

// GET /api/v1/transactions/:id
router.get('/:id', transactionController.getById);

module.exports = router;
