// ─────────────────────────────────────────────────────────────
//  src/controllers/risk.controller.js
//  HTTP request handlers for Invoice Risk & Stress Scenario endpoints.
// ─────────────────────────────────────────────────────────────
const riskService = require('../services/risk.service');

// GET /api/v1/risk/summary
const getRiskSummary = async (req, res, next) => {
  try {
    const { businessId, asOfDate } = req.query;
    const risk = await riskService.calculateInvoiceRisk(req.user.id, {
      businessId,
      asOfDate,
    });

    return res.status(200).json({
      success: true,
      data: { risk },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/risk/stress-scenarios
const getStressScenarios = async (req, res, next) => {
  try {
    const { businessId, asOfDate } = req.query;
    const data = await riskService.runStressScenarios(req.user.id, {
      businessId,
      asOfDate,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getRiskSummary,
  getStressScenarios,
};
