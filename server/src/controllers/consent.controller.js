// ─────────────────────────────────────────────────────────────
//  src/controllers/consent.controller.js
//  HTTP request handlers for Owner Data Consent management.
// ─────────────────────────────────────────────────────────────
const consentService = require('../services/consent.service');

// POST /api/v1/consents
const grantConsent = async (req, res, next) => {
  try {
    const consent = await consentService.grantConsent(req.user.id, req.body || {});
    return res.status(201).json({
      success: true,
      data: { consent },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/consents
const listConsents = async (req, res, next) => {
  try {
    const { businessId } = req.query;
    const consents = await consentService.listConsents(req.user.id, businessId);
    return res.status(200).json({
      success: true,
      data: { consents },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/consents/:id
const getConsentById = async (req, res, next) => {
  try {
    const consent = await consentService.getConsentById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { consent },
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/consents/:id
const revokeConsent = async (req, res, next) => {
  try {
    const consent = await consentService.revokeConsent(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { consent },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  grantConsent,
  listConsents,
  getConsentById,
  revokeConsent,
};
