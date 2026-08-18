// ─────────────────────────────────────────────────────────────
//  src/routes/consent.routes.js
//  Authenticated routes for Owner Data-Sharing Consent management.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const consentController = require('../controllers/consent.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  grantConsentSchema,
  queryConsentSchema,
} = require('../validators/consent.validators');

const router = Router();

// All owner consent management routes require authentication
router.use(authenticate);

// POST /api/v1/consents — Grant consent
router.post('/', validate({ body: grantConsentSchema }), consentController.grantConsent);

// GET /api/v1/consents — List consents owned by user's business
router.get('/', validate({ query: queryConsentSchema }), consentController.listConsents);

// GET /api/v1/consents/:id — Get consent details
router.get('/:id', consentController.getConsentById);

// DELETE /api/v1/consents/:id — Revoke consent
router.delete('/:id', consentController.revokeConsent);

module.exports = router;
