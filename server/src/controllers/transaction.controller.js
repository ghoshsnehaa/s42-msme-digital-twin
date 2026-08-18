// ─────────────────────────────────────────────────────────────
//  src/controllers/transaction.controller.js
//  HTTP request handlers for Transaction endpoints.
// ─────────────────────────────────────────────────────────────
const transactionService = require('../services/transaction.service');

// POST /api/v1/transactions
const create = async (req, res, next) => {
  try {
    const transaction = await transactionService.createTransaction(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      data: { transaction },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/transactions?businessId=xxx&direction=xxx&category=xxx
const list = async (req, res, next) => {
  try {
    const { businessId, direction, category, source } = req.query;
    if (!businessId) {
      const err = new Error('businessId query parameter is required');
      err.statusCode = 422;
      err.isOperational = true;
      throw err;
    }

    const transactions = await transactionService.listTransactions(req.user.id, businessId, {
      direction,
      category,
      source,
    });

    return res.status(200).json({
      success: true,
      data: { transactions },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/transactions/:id
const getById = async (req, res, next) => {
  try {
    const transaction = await transactionService.getTransactionById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { transaction },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { create, list, getById };
