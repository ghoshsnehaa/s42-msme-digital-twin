// ─────────────────────────────────────────────────────────────
//  src/routes/lender.routes.js
//  Consent-Controlled Read-Only Lender View endpoints.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const lenderController = require('../controllers/lender.controller');
const validate = require('../middleware/validate');
const { lenderViewQuerySchema } = require('../validators/consent.validators');

const router = Router();

// GET /api/v1/lender/view/:consentId — Read-only Lender View report
// (Does not require owner JWT authentication; access authorized via secret consent bearer link + state/expiry/scope check)
router.get('/view/:consentId', validate({ query: lenderViewQuerySchema }), lenderController.getLenderView);

module.exports = router;
