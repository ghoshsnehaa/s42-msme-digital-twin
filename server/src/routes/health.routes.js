// ─────────────────────────────────────────────────────────────
//  src/routes/health.routes.js
//  Liveness / readiness probe — no auth required.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const healthController = require('../controllers/health.controller');

const router = Router();

// GET /api/v1/health
router.get('/', healthController.getHealth);

module.exports = router;
