// ─────────────────────────────────────────────────────────────
//  src/services/payment.service.js
//  Payment business logic with atomic financial updates.
//
//  SECURITY RULE:
//  All payment operations are authorized through the two-level
//  ownership chain: User → Business (ownerId) → Payment (businessId).
//  Before any operation, the service verifies that the invoice's
//  businessId belongs to req.user.id.
//
//  BIGINT SERIALIZATION:
//  amountPaise is BigInt in PostgreSQL.
//  JSON.stringify cannot serialize BigInt natively.
//  serializePayment() converts all BigInt fields to strings.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const businessService = require('./business.service');

/**
 * Convert BigInt fields to JSON-safe strings.
 */
const serializePayment = (payment) => {
  if (!payment) return payment;
  return {
    ...payment,
    amountPaise: payment.amountPaise ? payment.amountPaise.toString() : '0',
    ...(payment.invoice && {
      invoice: {
        ...payment.invoice,
        amountPaise: payment.invoice.amountPaise ? payment.invoice.amountPaise.toString() : '0',
        taxPaise: payment.invoice.taxPaise ? payment.invoice.taxPaise.toString() : '0',
        paidPaise: payment.invoice.paidPaise ? payment.invoice.paidPaise.toString() : '0',
      },
    }),
  };
};

/**
 * Record a payment against an invoice.
 * Performs atomic updates inside a Prisma $transaction:
 *  1. Create Payment record
 *  2. Update Invoice paidPaise & status (PARTIALLY_PAID or PAID)
 *  3. Auto-create linked Transaction (INFLOW/INVOICE_RECEIPT or OUTFLOW/INVOICE_PAYMENT)
 */
const createPayment = async (userId, data) => {
  const { invoiceId, amountPaise, paymentDate, paymentMethod, reference, notes } = data;

  // 1. Fetch invoice to determine businessId and current balances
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

  // 2. Verify business ownership (two-level auth)
  await businessService.getBusinessById(userId, invoice.businessId);

  // 3. Financial calculations
  const totalPaise = invoice.amountPaise + invoice.taxPaise;
  const outstandingPaise = totalPaise - invoice.paidPaise;

  if (amountPaise > outstandingPaise) {
    const err = new Error('Payment amount exceeds invoice outstanding balance');
    err.statusCode = 422;
    err.isOperational = true;
    throw err;
  }

  const newPaidPaise = invoice.paidPaise + amountPaise;
  const newStatus = newPaidPaise === totalPaise ? 'PAID' : 'PARTIALLY_PAID';

  // 4. Auto-transaction attributes
  const isReceivable = invoice.type === 'RECEIVABLE';
  const direction = isReceivable ? 'INFLOW' : 'OUTFLOW';
  const category = isReceivable ? 'INVOICE_RECEIPT' : 'INVOICE_PAYMENT';
  const descAction = isReceivable ? 'Payment received for Invoice #' : 'Payment made for Invoice #';
  const description = `${descAction}${invoice.invoiceNumber}`;

  // 5. Execute atomic $transaction
  const [payment, updatedInvoice, autoTransaction] = await prisma.$transaction(
    async (tx) => {
      // Create Payment
      const createdPayment = await tx.payment.create({
        data: {
          businessId: invoice.businessId,
          invoiceId,
          amountPaise,
          paymentDate,
          paymentMethod,
          reference,
          notes,
        },
      });

      // Update Invoice
      const updatedInv = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          paidPaise: newPaidPaise,
          status: newStatus,
        },
        include: { customer: true },
      });

      // Create linked Transaction
      const createdTx = await tx.transaction.create({
        data: {
          businessId: invoice.businessId,
          direction,
          category,
          amountPaise,
          transactionDate: paymentDate,
          description,
          reference,
          source: 'payment_auto',
          paymentId: createdPayment.id,
        },
      });

      return [createdPayment, updatedInv, createdTx];
    },
  );

  logger.info(
    `[Payment] Created payment ${payment.id} for invoice ${invoiceId} (amount: ${amountPaise.toString()} paise)`,
  );

  return {
    payment: serializePayment(payment),
    invoice: {
      ...updatedInvoice,
      amountPaise: updatedInvoice.amountPaise.toString(),
      taxPaise: updatedInvoice.taxPaise.toString(),
      paidPaise: updatedInvoice.paidPaise.toString(),
    },
    transaction: {
      ...autoTransaction,
      amountPaise: autoTransaction.amountPaise.toString(),
    },
  };
};

/**
 * List payments for a business (optional invoiceId filter).
 */
const listPayments = async (userId, businessId, invoiceId = null) => {
  await businessService.getBusinessById(userId, businessId);

  const where = { businessId };
  if (invoiceId) {
    where.invoiceId = invoiceId;
  }

  const payments = await prisma.payment.findMany({
    where,
    include: { invoice: true },
    orderBy: { paymentDate: 'desc' },
  });

  return payments.map(serializePayment);
};

/**
 * Get a single payment by ID.
 */
const getPaymentById = async (userId, paymentId) => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { invoice: true },
  });

  if (!payment) {
    const err = new Error('Payment not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  await businessService.getBusinessById(userId, payment.businessId);

  return serializePayment(payment);
};

module.exports = {
  createPayment,
  listPayments,
  getPaymentById,
  serializePayment,
};
