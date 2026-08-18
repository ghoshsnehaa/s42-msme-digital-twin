// ─────────────────────────────────────────────────────────────
//  src/routes/aiInsights.routes.js
//  Authenticated routes for Owner AI Financial Insights.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const aiInsightsController = require('../controllers/aiInsights.controller');
const authenticate = require('../middleware/authenticate');

const router = Router();

// All owner AI insight endpoints require authentication
router.use(authenticate);

// GET /api/v1/insights/ai — Owner AI Financial Insights Endpoint
router.get('/ai', aiInsightsController.getOwnerAiInsights);

module.exports = router;
