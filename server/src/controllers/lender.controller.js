// ─────────────────────────────────────────────────────────────
//  src/controllers/lender.controller.js
//  Read-Only HTTP request handler for Lender View endpoints.
// ─────────────────────────────────────────────────────────────
const lenderService = require('../services/lender.service');

// GET /api/v1/lender/view/:consentId
const getLenderView = async (req, res, next) => {
  try {
    const { consentId } = req.params;
    const { consumerIdentifier, purpose } = req.query;

    const lenderView = await lenderService.getLenderView(consentId, {
      consumerIdentifier,
      purpose,
    });

    return res.status(200).json({
      success: true,
      data: lenderView,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getLenderView,
};
