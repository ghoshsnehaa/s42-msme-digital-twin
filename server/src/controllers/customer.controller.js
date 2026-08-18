// ─────────────────────────────────────────────────────────────
//  src/controllers/customer.controller.js
//  HTTP request handlers for Customer endpoints.
// ─────────────────────────────────────────────────────────────
const customerService = require('../services/customer.service');

// POST /api/v1/customers
const create = async (req, res, next) => {
  try {
    const customer = await customerService.createCustomer(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      data: { customer },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/customers?businessId=xxx
const list = async (req, res, next) => {
  try {
    const { businessId } = req.query;
    if (!businessId) {
      const err = new Error('businessId query parameter is required');
      err.statusCode = 422;
      err.isOperational = true;
      throw err;
    }

    const customers = await customerService.listCustomers(req.user.id, businessId);
    return res.status(200).json({
      success: true,
      data: { customers },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/customers/:id
const getById = async (req, res, next) => {
  try {
    const customer = await customerService.getCustomerById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { customer },
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/customers/:id
const update = async (req, res, next) => {
  try {
    const customer = await customerService.updateCustomer(req.user.id, req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { customer },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { create, list, getById, update };
