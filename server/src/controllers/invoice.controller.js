// ─────────────────────────────────────────────────────────────
//  src/controllers/invoice.controller.js
//  HTTP request handlers for Invoice endpoints.
// ─────────────────────────────────────────────────────────────
const invoiceService = require('../services/invoice.service');

// POST /api/v1/invoices
const create = async (req, res, next) => {
  try {
    const invoice = await invoiceService.createInvoice(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      data: { invoice },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/invoices?businessId=xxx
const list = async (req, res, next) => {
  try {
    const { businessId } = req.query;
    if (!businessId) {
      const err = new Error('businessId query parameter is required');
      err.statusCode = 422;
      err.isOperational = true;
      throw err;
    }

    const invoices = await invoiceService.listInvoices(req.user.id, businessId);
    return res.status(200).json({
      success: true,
      data: { invoices },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/invoices/:id
const getById = async (req, res, next) => {
  try {
    const invoice = await invoiceService.getInvoiceById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { invoice },
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/invoices/:id
const update = async (req, res, next) => {
  try {
    const invoice = await invoiceService.updateInvoice(req.user.id, req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { invoice },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { create, list, getById, update };
