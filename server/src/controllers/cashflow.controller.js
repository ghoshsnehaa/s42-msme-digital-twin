// ─────────────────────────────────────────────────────────────
//  src/controllers/cashflow.controller.js
//  HTTP request handlers for Cash Flow Digital Twin endpoints.
// ─────────────────────────────────────────────────────────────
const cashFlowService = require('../services/cashflow.service');

// GET /api/v1/cashflow
const getSummary = async (req, res, next) => {
  try {
    const { businessId, asOfDate } = req.query;
    const summary = await cashFlowService.calculateCashFlow(req.user.id, {
      businessId,
      asOfDate,
    });

    return res.status(200).json({
      success: true,
      data: { summary },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/cashflow/snapshot
const createSnapshot = async (req, res, next) => {
  try {
    const { businessId, asOfDate } = req.body || {};
    const snapshot = await cashFlowService.createSnapshot(req.user.id, {
      businessId,
      asOfDate,
    });

    return res.status(201).json({
      success: true,
      data: { snapshot },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/cashflow/snapshots
const listSnapshots = async (req, res, next) => {
  try {
    const { businessId } = req.query;
    const snapshots = await cashFlowService.listSnapshots(req.user.id, businessId);

    return res.status(200).json({
      success: true,
      data: { snapshots },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSummary,
  createSnapshot,
  listSnapshots,
};
