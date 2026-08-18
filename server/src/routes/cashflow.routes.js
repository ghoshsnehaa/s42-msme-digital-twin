// ─────────────────────────────────────────────────────────────
//  src/routes/cashflow.routes.js
//  Authenticated routes for Cash Flow Digital Twin calculations.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const cashFlowController = require('../controllers/cashflow.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  cashFlowQuerySchema,
  createSnapshotSchema,
} = require('../validators/cashflow.validators');

const router = Router();

// All cash-flow routes require authentication
router.use(authenticate);

// GET /api/v1/cashflow — Current deterministic cash flow state
router.get('/', validate({ query: cashFlowQuerySchema }), cashFlowController.getSummary);

// POST /api/v1/cashflow/snapshot — Record new snapshot
router.post('/snapshot', validate({ body: createSnapshotSchema }), cashFlowController.createSnapshot);

// GET /api/v1/cashflow/snapshots — List historical snapshots
router.get('/snapshots', cashFlowController.listSnapshots);

// Support path-param routes for backwards compatibility with stubs:
// GET /api/v1/cashflow/:businessId/snapshot
router.get('/:businessId/snapshot', (req, _res, next) => {
  req.query.businessId = req.params.businessId;
  return cashFlowController.getSummary(req, _res, next);
});

// POST /api/v1/cashflow/:businessId/snapshot
router.post('/:businessId/snapshot', (req, _res, next) => {
  req.body = { ...(req.body || {}), businessId: req.params.businessId };
  return cashFlowController.createSnapshot(req, _res, next);
});

module.exports = router;
