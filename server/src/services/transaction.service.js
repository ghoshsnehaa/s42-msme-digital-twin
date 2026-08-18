// ─────────────────────────────────────────────────────────────
//  src/services/transaction.service.js
//  Transaction business logic.
//
//  SECURITY RULE:
//  All transaction operations are authorized through the two-level
//  ownership chain: User → Business (ownerId) → Transaction (businessId).
//  Before any operation, the service verifies that the businessId
//  belongs to req.user.id.
//
//  BIGINT SERIALIZATION:
//  amountPaise is BigInt in PostgreSQL.
//  JSON.stringify cannot serialize BigInt natively.
//  serializeTransaction() converts all BigInt fields to strings.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const businessService = require('./business.service');

/**
 * Convert BigInt fields to JSON-safe strings.
 */
const serializeTransaction = (tx) => {
  if (!tx) return tx;
  return {
    ...tx,
    amountPaise: tx.amountPaise ? tx.amountPaise.toString() : '0',
  };
};

/**
 * Create a standalone manual transaction (salary, rent, tax, etc.).
 */
const createTransaction = async (userId, data) => {
  // Verify business ownership
  await businessService.getBusinessById(userId, data.businessId);

  const transaction = await prisma.transaction.create({
    data: {
      businessId: data.businessId,
      direction: data.direction,
      category: data.category,
      amountPaise: data.amountPaise,
      transactionDate: data.transactionDate,
      description: data.description,
      reference: data.reference,
      source: data.source || 'manual',
    },
  });

  logger.info(
    `[Transaction] Created ${transaction.direction} transaction ${transaction.id} for business ${data.businessId}`,
  );

  return serializeTransaction(transaction);
};

/**
 * List transactions for a business with optional filtering.
 */
const listTransactions = async (userId, businessId, filters = {}) => {
  await businessService.getBusinessById(userId, businessId);

  const where = { businessId };
  if (filters.direction) where.direction = filters.direction;
  if (filters.category) where.category = filters.category;
  if (filters.source) where.source = filters.source;

  const transactions = await prisma.transaction.findMany({
    where,
    orderBy: { transactionDate: 'desc' },
  });

  return transactions.map(serializeTransaction);
};

/**
 * Get a single transaction by ID.
 */
const getTransactionById = async (userId, transactionId) => {
  const tx = await prisma.transaction.findUnique({
    where: { id: transactionId },
  });

  if (!tx) {
    const err = new Error('Transaction not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  await businessService.getBusinessById(userId, tx.businessId);

  return serializeTransaction(tx);
};

module.exports = {
  createTransaction,
  listTransactions,
  getTransactionById,
  serializeTransaction,
};
