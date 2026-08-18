// ─────────────────────────────────────────────────────────────
//  src/services/invoice.service.js
//  Invoice business logic.
//
//  SECURITY RULE:
//  All invoice operations are authorized through the two-level
//  ownership chain: User → Business (ownerId) → Invoice (businessId).
//  Before any create/read/update, the service verifies that the
//  businessId belongs to req.user.id.
//
//  BIGINT SERIALIZATION:
//  amountPaise, taxPaise, paidPaise are BigInt in PostgreSQL.
//  JSON.stringify cannot serialize BigInt.
//  serializeInvoice() converts all BigInt fields to strings
//  at the HTTP boundary. Financial calculations remain in
//  integer paise — only the serialization changes.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const businessService = require('./business.service');

/**
 * Convert BigInt fields to JSON-safe strings.
 */
const serializeInvoice = (invoice) => {
  if (!invoice) return invoice;
  return {
    ...invoice,
    amountPaise: invoice.amountPaise.toString(),
    taxPaise: invoice.taxPaise.toString(),
    paidPaise: invoice.paidPaise.toString(),
  };
};

/**
 * Verify the business belongs to the authenticated user.
 */
const verifyBusinessOwnership = async (userId, businessId) => {
  return businessService.getBusinessById(userId, businessId);
};

/**
 * Verify a customerId belongs to the given businessId.
 * Prevents cross-business customer attachment.
 */
const verifyCustomerBelongsToBusiness = async (customerId, businessId) => {
  if (!customerId) return; // null customerId is valid for payables

  const customer = await prisma.customer.findFirst({
    where: { id: customerId, businessId },
  });

  if (!customer) {
    const err = new Error('Customer not found in this business');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }
};

/**
 * Create a new invoice.
 */
const createInvoice = async (userId, data) => {
  // 1. Verify business belongs to user
  await verifyBusinessOwnership(userId, data.businessId);

  // 2. Verify customer belongs to this business (if customerId provided)
  await verifyCustomerBelongsToBusiness(data.customerId, data.businessId);

  try {
    const invoice = await prisma.invoice.create({
      data,
      include: { customer: true },
    });

    logger.info(`[Invoice] Created invoice ${invoice.id} (${invoice.invoiceNumber}) for business ${data.businessId}`);
    return serializeInvoice(invoice);
  } catch (err) {
    if (err.code === 'P2002') {
      const conflictErr = new Error(
        `Invoice number "${data.invoiceNumber}" already exists for this business`,
      );
      conflictErr.statusCode = 409;
      conflictErr.isOperational = true;
      throw conflictErr;
    }
    throw err;
  }
};

/**
 * List all invoices for a business, scoped to the authenticated user.
 */
const listInvoices = async (userId, businessId) => {
  await verifyBusinessOwnership(userId, businessId);

  const invoices = await prisma.invoice.findMany({
    where: { businessId },
    include: { customer: true },
    orderBy: { createdAt: 'desc' },
  });

  return invoices.map(serializeInvoice);
};

/**
 * Get a single invoice by ID, scoped to authenticated user's businesses.
 */
const getInvoiceById = async (userId, invoiceId) => {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { customer: true },
  });

  if (!invoice) {
    const err = new Error('Invoice not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  // Verify the invoice's business belongs to this user
  await verifyBusinessOwnership(userId, invoice.businessId);

  return serializeInvoice(invoice);
};

/**
 * Update an invoice, scoped to authenticated user's businesses.
 */
const updateInvoice = async (userId, invoiceId, data) => {
  // Verify the invoice exists and belongs to this user's business
  const existing = await getInvoiceById(userId, invoiceId);

  // If customerId is being changed, verify the new customer belongs to the same business
  if (data.customerId !== undefined) {
    await verifyCustomerBelongsToBusiness(data.customerId, existing.businessId);
  }

  try {
    const updated = await prisma.invoice.update({
      where: { id: invoiceId },
      data,
      include: { customer: true },
    });

    logger.info(`[Invoice] Updated invoice ${invoiceId}`);
    return serializeInvoice(updated);
  } catch (err) {
    if (err.code === 'P2002') {
      const conflictErr = new Error(
        `Invoice number "${data.invoiceNumber}" already exists for this business`,
      );
      conflictErr.statusCode = 409;
      conflictErr.isOperational = true;
      throw conflictErr;
    }
    throw err;
  }
};

module.exports = {
  createInvoice,
  listInvoices,
  getInvoiceById,
  updateInvoice,
  serializeInvoice,
};
