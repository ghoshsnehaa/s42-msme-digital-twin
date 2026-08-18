// ─────────────────────────────────────────────────────────────
//  src/controllers/business.controller.js
//  HTTP request handlers for Business profile endpoints.
// ─────────────────────────────────────────────────────────────
const businessService = require('../services/business.service');

// GET /api/v1/businesses
const list = async (req, res, next) => {
  try {
    const businesses = await businessService.listBusinesses(req.user.id);
    return res.status(200).json({
      success: true,
      data: { businesses },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/businesses
const create = async (req, res, next) => {
  try {
    const business = await businessService.createBusiness(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      data: { business },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/businesses/:id
const getById = async (req, res, next) => {
  try {
    const business = await businessService.getBusinessById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      data: { business },
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/businesses/:id
const update = async (req, res, next) => {
  try {
    const business = await businessService.updateBusiness(req.user.id, req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { business },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, getById, update };
