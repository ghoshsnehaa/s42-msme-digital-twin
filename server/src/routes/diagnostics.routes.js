// ─────────────────────────────────────────────────────────────
//  src/routes/diagnostics.routes.js
//  Authenticated routes for Owner Financial Health Diagnostics.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const diagnosticsController = require('../controllers/diagnostics.controller');
const authenticate = require('../middleware/authenticate');

const router = Router();

// All owner diagnostic endpoints require authentication
router.use(authenticate);

// GET /api/v1/diagnostics — Owner Financial Health Diagnostic Analysis
router.get('/', diagnosticsController.getDiagnostics);

module.exports = router;
