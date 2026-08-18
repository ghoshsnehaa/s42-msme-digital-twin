// ─────────────────────────────────────────────────────────────
//  src/routes/business.routes.js
//  Authenticated routes for MSME Business profile management.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');
const businessController = require('../controllers/business.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  createBusinessSchema,
  updateBusinessSchema,
} = require('../validators/business.validators');

const router = Router();

// All business routes require authentication
router.use(authenticate);

// GET /api/v1/businesses — List authenticated user's businesses
router.get('/', businessController.list);

// POST /api/v1/businesses — Create new business
router.post('/', validate({ body: createBusinessSchema }), businessController.create);

// GET /api/v1/businesses/:id — Get specific business by ID
router.get('/:id', businessController.getById);

// PATCH /api/v1/businesses/:id — Update specific business
router.patch('/:id', validate({ body: updateBusinessSchema }), businessController.update);

module.exports = router;
