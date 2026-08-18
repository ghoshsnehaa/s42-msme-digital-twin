// ─────────────────────────────────────────────────────────────
//  src/services/cashflow.service.js
//  Deterministic Cash-Flow Digital Twin Calculation Engine.
//
//  FINANCIAL INTEGRITY POLICY:
//  - Pure integer BigInt paise arithmetic internally.
//  - Outstanding Invoice = (amountPaise + taxPaise) - paidPaise.
//  - Active invoice statuses: ISSUED, PARTIALLY_PAID, OVERDUE.
//  - Inactive / excluded from outstanding: DRAFT, PAID, CANCELLED, WRITTEN_OFF.
//  - Recorded Opening Balance = 0n (recorded ledger starting point).
//  - Recorded Closing Position = opening + (inflow - outflow).
//  - BigInt fields serialized to strings at the HTTP boundary.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const businessService = require('./business.service');

const ENGINE_VERSION = '1.0.0';
const DISCLAIMER = 'Based on recorded transactions; bank balance not connected.';

/**
 * Convert BigInt fields in a summary object to JSON-safe strings.
 */
const serializeCashFlowSummary = (summary) => {
  if (!summary) return summary;
  return {
    ...summary,
    totalInflowPaise: summary.totalInflowPaise.toString(),
    totalOutflowPaise: summary.totalOutflowPaise.toString(),
    netCashFlowPaise: summary.netCashFlowPaise.toString(),
    recordedOpeningBalancePaise: summary.recordedOpeningBalancePaise.toString(),
    recordedClosingPositionPaise: summary.recordedClosingPositionPaise.toString(),
    totalReceivablesPaise: summary.totalReceivablesPaise.toString(),
    totalPayablesPaise: summary.totalPayablesPaise.toString(),
    workingCapitalPaise: summary.workingCapitalPaise.toString(),
  };
};

/**
 * Convert BigInt fields in a snapshot object to JSON-safe strings.
 */
const serializeSnapshot = (snapshot) => {
  if (!snapshot) return snapshot;
  return {
    ...snapshot,
    openingBalancePaise: snapshot.openingBalancePaise.toString(),
    closingBalancePaise: snapshot.closingBalancePaise.toString(),
    totalReceivablesPaise: snapshot.totalReceivablesPaise.toString(),
    totalPayablesPaise: snapshot.totalPayablesPaise.toString(),
    workingCapitalPaise: snapshot.workingCapitalPaise.toString(),
  };
};

/**
 * Resolve target business for authenticated user.
 * Verifies ownership if businessId is supplied; otherwise fetches user's primary business.
 */
const resolveBusiness = async (userId, businessId = null) => {
  if (businessId) {
    return businessService.getBusinessById(userId, businessId);
  }

  const business = await prisma.business.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: 'asc' },
  });

  if (!business) {
    const err = new Error('No business profile found for this user');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  return business;
};

/**
 * Calculate deterministic cash flow metrics from recorded facts.
 */
const calculateCashFlow = async (userId, options = {}) => {
  const { businessId = null, asOfDate = null, startingBalancePaise = 0n } = options;

  // 1. Resolve & authorize business
  const business = await resolveBusiness(userId, businessId);
  const targetBusinessId = business.id;

  // 2. Build date bounds
  const effectiveAsOfDate = asOfDate ? new Date(asOfDate) : new Date();

  // 3. Fetch Transactions (INFLOW & OUTFLOW)
  const txWhere = {
    businessId: targetBusinessId,
    transactionDate: { lte: effectiveAsOfDate },
  };

  const transactions = await prisma.transaction.findMany({
    where: txWhere,
    orderBy: { transactionDate: 'asc' },
  });

  let totalInflowPaise = 0n;
  let totalOutflowPaise = 0n;

  for (const tx of transactions) {
    if (tx.direction === 'INFLOW') {
      totalInflowPaise += tx.amountPaise;
    } else if (tx.direction === 'OUTFLOW') {
      totalOutflowPaise += tx.amountPaise;
    }
  }

  const netCashFlowPaise = totalInflowPaise - totalOutflowPaise;
  const recordedOpeningBalancePaise = startingBalancePaise;
  const recordedClosingPositionPaise = recordedOpeningBalancePaise + netCashFlowPaise;

  // 4. Fetch Active Invoices for Receivables & Payables
  const invWhere = {
    businessId: targetBusinessId,
    status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
    invoiceDate: { lte: effectiveAsOfDate },
  };

  const invoices = await prisma.invoice.findMany({
    where: invWhere,
  });

  let totalReceivablesPaise = 0n;
  let totalPayablesPaise = 0n;

  for (const inv of invoices) {
    const totalValuePaise = inv.amountPaise + inv.taxPaise;
    let outstandingPaise = totalValuePaise - inv.paidPaise;
    if (outstandingPaise < 0n) outstandingPaise = 0n;

    if (inv.type === 'RECEIVABLE') {
      totalReceivablesPaise += outstandingPaise;
    } else if (inv.type === 'PAYABLE') {
      totalPayablesPaise += outstandingPaise;
    }
  }

  // 5. Derived Metrics
  const workingCapitalPaise = totalReceivablesPaise - totalPayablesPaise;

  // Current ratio in basis points (1.25 -> 12500 bps). Null if payables == 0.
  let currentRatioBps = null;
  if (totalPayablesPaise > 0n) {
    currentRatioBps = Number((totalReceivablesPaise * 10000n) / totalPayablesPaise);
  }

  const rawInputJson = {
    transactionCount: transactions.length,
    activeInvoiceCount: invoices.length,
    asOfDate: effectiveAsOfDate.toISOString(),
    isBankConnected: false,
    disclaimer: DISCLAIMER,
    engineVersion: ENGINE_VERSION,
  };

  const summary = {
    businessId: targetBusinessId,
    businessName: business.name,
    asOfDate: effectiveAsOfDate.toISOString(),
    engineVersion: ENGINE_VERSION,
    isBankConnected: false,
    disclaimer: DISCLAIMER,
    transactionCount: transactions.length,
    activeInvoiceCount: invoices.length,
    totalInflowPaise,
    totalOutflowPaise,
    netCashFlowPaise,
    recordedOpeningBalancePaise,
    recordedClosingPositionPaise,
    totalReceivablesPaise,
    totalPayablesPaise,
    workingCapitalPaise,
    currentRatioBps,
    rawInputJson,
  };

  logger.info(
    `[CashFlowEngine] Calculated cash flow for business ${targetBusinessId}: Net ${netCashFlowPaise.toString()} paise`,
  );

  return serializeCashFlowSummary(summary);
};

/**
 * Generate and store a CashFlowSnapshot audit record.
 */
const createSnapshot = async (userId, options = {}) => {
  const summaryRaw = await calculateCashFlow(userId, options);

  const snapshot = await prisma.cashFlowSnapshot.create({
    data: {
      businessId: summaryRaw.businessId,
      snapshotDate: new Date(summaryRaw.asOfDate),
      openingBalancePaise: BigInt(summaryRaw.recordedOpeningBalancePaise),
      closingBalancePaise: BigInt(summaryRaw.recordedClosingPositionPaise),
      totalReceivablesPaise: BigInt(summaryRaw.totalReceivablesPaise),
      totalPayablesPaise: BigInt(summaryRaw.totalPayablesPaise),
      workingCapitalPaise: BigInt(summaryRaw.workingCapitalPaise),
      currentRatioBps: summaryRaw.currentRatioBps,
      engineVersion: summaryRaw.engineVersion,
      rawInputJson: summaryRaw.rawInputJson,
    },
  });

  logger.info(`[CashFlowEngine] Created snapshot ${snapshot.id} for business ${summaryRaw.businessId}`);

  return serializeSnapshot(snapshot);
};

/**
 * List historical snapshots for a business.
 */
const listSnapshots = async (userId, businessId = null) => {
  const business = await resolveBusiness(userId, businessId);

  const snapshots = await prisma.cashFlowSnapshot.findMany({
    where: { businessId: business.id },
    orderBy: { snapshotDate: 'desc' },
  });

  return snapshots.map(serializeSnapshot);
};

module.exports = {
  calculateCashFlow,
  createSnapshot,
  listSnapshots,
  serializeCashFlowSummary,
  serializeSnapshot,
  ENGINE_VERSION,
  DISCLAIMER,
};
