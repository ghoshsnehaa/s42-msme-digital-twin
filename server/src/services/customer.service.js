// ─────────────────────────────────────────────────────────────
//  src/services/customer.service.js
//  Customer business logic.
//
//  SECURITY RULE:
//  All customer queries are scoped by businessId.
//  Before any operation, the caller MUST verify that businessId
//  belongs to req.user.id via businessService.getBusinessById().
//  This two-level check prevents cross-tenant data access:
//    User → Business (ownerId) → Customer (businessId)
//
//  BIGINT SERIALIZATION:
//  creditLimit is a BigInt in Prisma/PostgreSQL.
//  JSON.stringify cannot serialize BigInt natively.
//  serializeCustomer() converts BigInt fields to strings
//  at the HTTP boundary, preserving integer paise semantics.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const businessService = require('./business.service');

/**
 * Convert BigInt fields to JSON-safe strings.
 * Called at the service boundary before data reaches controllers.
 */
const serializeCustomer = (customer) => {
  if (!customer) return customer;
  return {
    ...customer,
    creditLimit:
      customer.creditLimit !== null && customer.creditLimit !== undefined
        ? customer.creditLimit.toString()
        : null,
  };
};

/**
 * Verify the business belongs to the authenticated user.
 * Throws 404 if the business doesn't exist or isn't owned by userId.
 */
const verifyBusinessOwnership = async (userId, businessId) => {
  return businessService.getBusinessById(userId, businessId);
};

/**
 * Create a new customer for a verified business.
 */
const createCustomer = async (userId, data) => {
  // Two-level auth: verify business belongs to this user
  await verifyBusinessOwnership(userId, data.businessId);

  const customer = await prisma.customer.create({ data });

  logger.info(`[Customer] Created customer ${customer.id} for business ${data.businessId}`);
  return serializeCustomer(customer);
};

/**
 * List all customers belonging to a specific business,
 * scoped to the authenticated user's ownership.
 */
const listCustomers = async (userId, businessId) => {
  await verifyBusinessOwnership(userId, businessId);

  const customers = await prisma.customer.findMany({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
  });

  return customers.map(serializeCustomer);
};

/**
 * Get a single customer by ID, scoped to authenticated user's businesses.
 * Returns 404 for non-existent or cross-tenant customers.
 */
const getCustomerById = async (userId, customerId) => {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    const err = new Error('Customer not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  // Verify the customer's business belongs to this user
  await verifyBusinessOwnership(userId, customer.businessId);

  return serializeCustomer(customer);
};

/**
 * Update a customer, scoped to authenticated user's businesses.
 */
const updateCustomer = async (userId, customerId, data) => {
  // First verify the customer exists and belongs to this user's business
  await getCustomerById(userId, customerId);

  const updated = await prisma.customer.update({
    where: { id: customerId },
    data,
  });

  logger.info(`[Customer] Updated customer ${customerId}`);
  return serializeCustomer(updated);
};

module.exports = {
  createCustomer,
  listCustomers,
  getCustomerById,
  updateCustomer,
  serializeCustomer,
};
