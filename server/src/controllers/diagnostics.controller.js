// ─────────────────────────────────────────────────────────────
//  src/controllers/diagnostics.controller.js
//  HTTP request handlers for Owner Financial Health Diagnostics.
// ─────────────────────────────────────────────────────────────
const diagnosticsService = require('../services/diagnostics.service');

// GET /api/v1/diagnostics
const getDiagnostics = async (req, res, next) => {
  try {
    const { businessId, asOfDate } = req.query;

    const diagnostics = await diagnosticsService.runDiagnostics(req.user.id, {
      businessId,
      asOfDate,
    });

    return res.status(200).json({
      success: true,
      data: { diagnostics },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDiagnostics,
};
