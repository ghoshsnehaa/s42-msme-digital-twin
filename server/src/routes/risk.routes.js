// ─────────────────────────────────────────────────────────────
//  src/routes/risk.routes.js
//  Authenticated routes for Invoice Risk & Stress Scenarios.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const riskController = require('../controllers/risk.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  riskQuerySchema,
  stressQuerySchema,
} = require('../validators/risk.validators');

const router = Router();

// All risk routes require authentication
router.use(authenticate);

// GET /api/v1/risk/summary — Invoice Risk Analysis
router.get('/summary', validate({ query: riskQuerySchema }), riskController.getRiskSummary);

// GET /api/v1/risk/stress-scenarios — Deterministic What-If Stress Simulations
router.get('/stress-scenarios', validate({ query: stressQuerySchema }), riskController.getStressScenarios);

module.exports = router;
