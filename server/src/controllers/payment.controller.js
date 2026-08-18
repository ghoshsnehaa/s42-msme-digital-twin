// ─────────────────────────────────────────────────────────────
//  src/controllers/payment.controller.js
//  HTTP request handlers for Payment endpoints.
// ─────────────────────────────────────────────────────────────
const paymentService = require('../services/payment.service');

// POST /api/v1/payments
const create = async (req, res, next) => {
  try {
    const result = await paymentService.createPayment(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/payments?businessId=xxx&invoiceId=yyy
const list = async (req, res, next) => {
  try {
    const { businessId, invoiceId } = req.query;
    if (!businessId) {
      const err = new Error('businessId query parameter is required');
      err.statusCode = 422;
      err.isOperational = true;
      throw err;
    }

    const payments = await paymentService.listPayments(req.user.id, businessId, invoiceId);
    return res.status(200).json({
      success: true,
      data: { payments },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/payments/:id
const getById = async (req, res, next) => {
  try {
    const payment = await paymentService.getPaymentById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { payment },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { create, list, getById };
