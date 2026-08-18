// ─────────────────────────────────────────────────────────────
//  src/services/risk.service.js
//  Deterministic Invoice Risk & Stress Scenario Engine.
//
//  FINANCIAL INTEGRITY POLICY:
//  - Pure integer BigInt paise arithmetic internally.
//  - Reuses cashFlowService.calculateCashFlow to avoid duplicate financial truth.
//  - Zero black-box AI scores; fully transparent formulas.
//  - Stress scenarios are simulations ONLY and do not alter real database records.
//  - All BigInt monetary fields serialized to JSON-safe strings.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const cashFlowService = require('./cashflow.service');

const SEVERITY_LEVELS = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

/**
 * Determine overall risk status from a list of severity strings.
 */
const getHighestSeverity = (severities = []) => {
  let highest = 'LOW';
  for (const s of severities) {
    if ((SEVERITY_LEVELS[s] || 1) > (SEVERITY_LEVELS[highest] || 1)) {
      highest = s;
    }
  }
  return highest;
};

/**
 * Format basis points to percentage string (e.g. 2500 -> "25.0%")
 */
const bpsToPercent = (bps) => {
  if (bps === null || bps === undefined) return '0.0%';
  return `${(Number(bps) / 100).toFixed(1)}%`;
};

/**
 * Convert BigInt fields in risk summary to JSON-safe strings.
 */
const serializeRiskSummary = (risk) => {
  if (!risk) return risk;
  const { _internal, ...rest } = risk;
  return {
    ...rest,
    totalReceivablesPaise: rest.totalReceivablesPaise.toString(),
    totalPayablesPaise: rest.totalPayablesPaise.toString(),
    totalOverduePaise: rest.totalOverduePaise.toString(),
    largestCustomerExposurePaise: rest.largestCustomerExposurePaise.toString(),
    largestInvoiceExposurePaise: rest.largestInvoiceExposurePaise.toString(),
    recordedClosingPositionPaise: rest.recordedClosingPositionPaise.toString(),
    workingCapitalPaise: rest.workingCapitalPaise.toString(),
    totalInflowPaise: rest.totalInflowPaise.toString(),
    totalOutflowPaise: rest.totalOutflowPaise.toString(),
  };
};

/**
 * Convert BigInt fields in stress scenarios to JSON-safe strings.
 */
const serializeStressScenario = (sc) => {
  if (!sc) return sc;
  return {
    ...sc,
    baselineLedgerPositionPaise: sc.baselineLedgerPositionPaise.toString(),
    stressedLedgerPositionPaise: sc.stressedLedgerPositionPaise.toString(),
    cashImpactPaise: sc.cashImpactPaise.toString(),
    affectedAmountPaise: sc.affectedAmountPaise.toString(),
    stressedWorkingCapitalPaise: sc.stressedWorkingCapitalPaise.toString(),
  };
};

/**
 * Internal raw risk computation returning BigInt primitives.
 */
const computeRawInvoiceRisk = async (userId, options = {}) => {
  const cf = await cashFlowService.calculateCashFlow(userId, options);

  // Convert BigInt values from cashFlowService strings back to BigInt
  const totalReceivablesPaise = BigInt(cf.totalReceivablesPaise);
  const totalPayablesPaise = BigInt(cf.totalPayablesPaise);
  const recordedClosingPositionPaise = BigInt(cf.recordedClosingPositionPaise);
  const workingCapitalPaise = BigInt(cf.workingCapitalPaise);
  const netCashFlowPaise = BigInt(cf.netCashFlowPaise);
  const totalInflowPaise = BigInt(cf.totalInflowPaise);
  const totalOutflowPaise = BigInt(cf.totalOutflowPaise);

  const effectiveAsOfDate = cf.asOfDate ? new Date(cf.asOfDate) : new Date();

  // Fetch active RECEIVABLE invoices with customer details
  const invoices = await prisma.invoice.findMany({
    where: {
      businessId: cf.businessId,
      type: 'RECEIVABLE',
      status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
      invoiceDate: { lte: effectiveAsOfDate },
    },
    include: {
      customer: true,
    },
  });

  // 1. Overdue Invoice Risk
  let totalOverduePaise = 0n;
  let overdueCount = 0;

  for (const inv of invoices) {
    const totalVal = inv.amountPaise + inv.taxPaise;
    let outstanding = totalVal - inv.paidPaise;
    if (outstanding < 0n) outstanding = 0n;

    const isOverdue = inv.status === 'OVERDUE' || (inv.dueDate && new Date(inv.dueDate) < effectiveAsOfDate);
    if (isOverdue && outstanding > 0n) {
      totalOverduePaise += outstanding;
      overdueCount += 1;
    }
  }

  let overduePercentageBps = 0;
  let overdueSeverity = 'LOW';
  let overdueExplanation = 'No overdue invoices detected.';

  if (totalReceivablesPaise > 0n) {
    overduePercentageBps = Number((totalOverduePaise * 10000n) / totalReceivablesPaise);
    if (overduePercentageBps > 5000) {
      overdueSeverity = 'CRITICAL';
      overdueExplanation = `Critical overdue exposure: ${bpsToPercent(overduePercentageBps)} of receivables are overdue.`;
    } else if (overduePercentageBps > 2500) {
      overdueSeverity = 'HIGH';
      overdueExplanation = `High overdue exposure: ${bpsToPercent(overduePercentageBps)} of receivables are overdue.`;
    } else if (overduePercentageBps > 0) {
      overdueSeverity = 'MEDIUM';
      overdueExplanation = `Moderate overdue exposure: ${bpsToPercent(overduePercentageBps)} of receivables are overdue.`;
    }
  } else {
    overdueExplanation = 'No active receivables to analyze for overdue status.';
  }

  // 2. Customer Concentration Risk
  const customerMap = new Map(); // customerId -> { name, exposurePaise }

  for (const inv of invoices) {
    const totalVal = inv.amountPaise + inv.taxPaise;
    let outstanding = totalVal - inv.paidPaise;
    if (outstanding < 0n) outstanding = 0n;
    if (outstanding === 0n) continue;

    const custId = inv.customerId || 'UNASSIGNED';
    const custName = inv.customer?.name || 'Unassigned Customer';

    const existing = customerMap.get(custId) || { name: custName, exposurePaise: 0n };
    existing.exposurePaise += outstanding;
    customerMap.set(custId, existing);
  }

  let largestCustomerName = 'None';
  let largestCustomerExposurePaise = 0n;
  let customerConcentrationBps = 0;
  let customerSeverity = 'LOW';
  let customerExplanation = 'Insufficient data: No active receivables.';

  if (totalReceivablesPaise > 0n && customerMap.size > 0) {
    for (const [, cust] of customerMap.entries()) {
      if (cust.exposurePaise > largestCustomerExposurePaise) {
        largestCustomerExposurePaise = cust.exposurePaise;
        largestCustomerName = cust.name;
      }
    }

    customerConcentrationBps = Number((largestCustomerExposurePaise * 10000n) / totalReceivablesPaise);

    if (customerConcentrationBps > 7500) {
      customerSeverity = 'CRITICAL';
      customerExplanation = `Critical customer concentration: ${bpsToPercent(customerConcentrationBps)} of receivables depend on customer "${largestCustomerName}".`;
    } else if (customerConcentrationBps > 5000) {
      customerSeverity = 'HIGH';
      customerExplanation = `High customer concentration: ${bpsToPercent(customerConcentrationBps)} of receivables depend on customer "${largestCustomerName}".`;
    } else if (customerConcentrationBps > 3000) {
      customerSeverity = 'MEDIUM';
      customerExplanation = `Moderate customer concentration: ${bpsToPercent(customerConcentrationBps)} of receivables depend on customer "${largestCustomerName}".`;
    } else {
      customerSeverity = 'LOW';
      customerExplanation = `Low customer concentration: Largest customer "${largestCustomerName}" accounts for ${bpsToPercent(customerConcentrationBps)} of receivables.`;
    }
  }

  // 3. Large-Invoice Concentration Risk
  let largestInvoiceNumber = 'None';
  let largestInvoiceExposurePaise = 0n;
  let invoiceConcentrationBps = 0;
  let invoiceSeverity = 'LOW';
  let invoiceExplanation = 'Insufficient data: No active invoices.';

  if (totalReceivablesPaise > 0n && invoices.length > 0) {
    for (const inv of invoices) {
      const totalVal = inv.amountPaise + inv.taxPaise;
      let outstanding = totalVal - inv.paidPaise;
      if (outstanding < 0n) outstanding = 0n;

      if (outstanding > largestInvoiceExposurePaise) {
        largestInvoiceExposurePaise = outstanding;
        largestInvoiceNumber = inv.invoiceNumber;
      }
    }

    if (largestInvoiceExposurePaise > 0n) {
      invoiceConcentrationBps = Number((largestInvoiceExposurePaise * 10000n) / totalReceivablesPaise);

      if (invoiceConcentrationBps > 6000) {
        invoiceSeverity = 'CRITICAL';
        invoiceExplanation = `Critical single-invoice concentration: Invoice #${largestInvoiceNumber} represents ${bpsToPercent(invoiceConcentrationBps)} of total receivables.`;
      } else if (invoiceConcentrationBps > 4000) {
        invoiceSeverity = 'HIGH';
        invoiceExplanation = `High single-invoice concentration: Invoice #${largestInvoiceNumber} represents ${bpsToPercent(invoiceConcentrationBps)} of total receivables.`;
      } else if (invoiceConcentrationBps > 2500) {
        invoiceSeverity = 'MEDIUM';
        invoiceExplanation = `Moderate single-invoice concentration: Invoice #${largestInvoiceNumber} represents ${bpsToPercent(invoiceConcentrationBps)} of total receivables.`;
      } else {
        invoiceSeverity = 'LOW';
        invoiceExplanation = `Low single-invoice exposure: Largest invoice #${largestInvoiceNumber} represents ${bpsToPercent(invoiceConcentrationBps)} of total receivables.`;
      }
    }
  }

  // 4. Cash-Flow & Payable Pressure
  let cashFlowSeverity = 'LOW';
  let cashFlowExplanation = 'Positive net cash flow and working capital.';

  if (netCashFlowPaise < 0n) {
    cashFlowSeverity = 'HIGH';
    cashFlowExplanation = 'Cash-flow pressure: Recorded outflows exceed inflows.';
  }
  if (totalPayablesPaise > totalReceivablesPaise) {
    cashFlowSeverity = 'CRITICAL';
    cashFlowExplanation = 'Severe working-capital deficit: Outstanding payables exceed receivables.';
  }

  // Overall Risk Status
  const overallSeverity = getHighestSeverity([
    overdueSeverity,
    customerSeverity,
    invoiceSeverity,
    cashFlowSeverity,
  ]);

  return {
    businessId: cf.businessId,
    businessName: cf.businessName,
    asOfDate: cf.asOfDate,
    engineVersion: cf.engineVersion,
    overallSeverity,
    totalReceivablesPaise,
    totalPayablesPaise,
    totalOverduePaise,
    overdueCount,
    overduePercentageBps,
    overdueSeverity,
    overdueExplanation,
    largestCustomerName,
    largestCustomerExposurePaise,
    customerConcentrationBps,
    customerSeverity,
    customerExplanation,
    largestInvoiceNumber,
    largestInvoiceExposurePaise,
    invoiceConcentrationBps,
    invoiceSeverity,
    invoiceExplanation,
    cashFlowSeverity,
    cashFlowExplanation,
    recordedClosingPositionPaise,
    workingCapitalPaise,
    currentRatioBps: cf.currentRatioBps,
    activeInvoiceCount: invoices.length,
    distinctCustomerCount: customerMap.size,
    totalInflowPaise,
    totalOutflowPaise,
  };
};

/**
 * Calculate deterministic Invoice Risk Analysis for a business.
 */
const calculateInvoiceRisk = async (userId, options = {}) => {
  const rawRisk = await computeRawInvoiceRisk(userId, options);
  logger.info(`[RiskEngine] Computed risk analysis for business ${rawRisk.businessId}: Status ${rawRisk.overallSeverity}`);
  return serializeRiskSummary(rawRisk);
};

/**
 * Calculate deterministic What-If Stress Scenarios for a business.
 */
const runStressScenarios = async (userId, options = {}) => {
  const raw = await computeRawInvoiceRisk(userId, options);

  const baselinePosition = raw.recordedClosingPositionPaise;
  const totalReceivables = raw.totalReceivablesPaise;
  const totalPayables = raw.totalPayablesPaise;
  const totalOutflow = raw.totalOutflowPaise;
  const workingCapital = raw.workingCapitalPaise;

  const scenarios = [];

  // Helper to construct scenario object
  const createScenario = (id, name, description, delayedPaise, affectedPaise, explanationStr) => {
    const stressedPosition = baselinePosition - delayedPaise;
    const cashImpactPaise = -delayedPaise;
    const stressedWorkingCap = workingCapital - delayedPaise;

    let stressedRatioBps = null;
    if (totalPayables > 0n) {
      const stressedReceivables = totalReceivables - delayedPaise;
      const rec = stressedReceivables > 0n ? stressedReceivables : 0n;
      stressedRatioBps = Number((rec * 10000n) / totalPayables);
    }

    let riskLevel = 'LOW';
    if (stressedPosition < 0n) {
      riskLevel = 'CRITICAL';
    } else if (cashImpactPaise < 0n && stressedPosition < (baselinePosition / 2n)) {
      riskLevel = 'HIGH';
    } else if (cashImpactPaise < 0n) {
      riskLevel = 'MEDIUM';
    }

    return serializeStressScenario({
      id,
      name,
      description,
      baselineLedgerPositionPaise: baselinePosition,
      stressedLedgerPositionPaise: stressedPosition,
      cashImpactPaise,
      affectedAmountPaise: affectedPaise,
      stressedWorkingCapitalPaise: stressedWorkingCap,
      stressedCurrentRatioBps: stressedRatioBps,
      riskLevel,
      explanation: explanationStr,
      isSimulation: true,
    });
  };

  // Scenario A: 10% Receivable Collection Delay
  const delay10Paise = (totalReceivables * 10n) / 100n;
  scenarios.push(
    createScenario(
      'scenario_a_10pct_delay',
      '10% Receivable Delay',
      'Simulates a 10% delay in customer receivable collections.',
      delay10Paise,
      totalReceivables,
      totalReceivables > 0n
        ? `10% of active receivables (₹${(Number(delay10Paise) / 100).toFixed(2)}) delayed.`
        : 'Insufficient data: No active receivables to delay.',
    ),
  );

  // Scenario B: 25% Receivable Collection Delay
  const delay25Paise = (totalReceivables * 25n) / 100n;
  scenarios.push(
    createScenario(
      'scenario_b_25pct_delay',
      '25% Receivable Delay',
      'Simulates a 25% delay in customer receivable collections.',
      delay25Paise,
      totalReceivables,
      totalReceivables > 0n
        ? `25% of active receivables (₹${(Number(delay25Paise) / 100).toFixed(2)}) delayed.`
        : 'Insufficient data: No active receivables to delay.',
    ),
  );

  // Scenario C: 50% Receivable Collection Delay
  const delay50Paise = (totalReceivables * 50n) / 100n;
  scenarios.push(
    createScenario(
      'scenario_c_50pct_delay',
      '50% Receivable Delay (Severe)',
      'Simulates a severe 50% delay in customer receivable collections.',
      delay50Paise,
      totalReceivables,
      totalReceivables > 0n
        ? `Severe 50% delay (₹${(Number(delay50Paise) / 100).toFixed(2)}) across receivables.`
        : 'Insufficient data: No active receivables to delay.',
    ),
  );

  // Scenario D: Top Customer Payment Delay
  const topCustDelayPaise = raw.largestCustomerExposurePaise;
  scenarios.push(
    createScenario(
      'scenario_d_top_customer_delay',
      'Top Customer Payment Delay',
      `Simulates total payment delay from largest customer (${raw.largestCustomerName}).`,
      topCustDelayPaise,
      topCustDelayPaise,
      topCustDelayPaise > 0n
        ? `Top customer "${raw.largestCustomerName}" payment of ₹${(Number(topCustDelayPaise) / 100).toFixed(2)} delayed.`
        : 'Insufficient data: No active customer exposure.',
    ),
  );

  // Scenario E: Largest Invoice Payment Delay
  const topInvDelayPaise = raw.largestInvoiceExposurePaise;
  scenarios.push(
    createScenario(
      'scenario_e_largest_invoice_delay',
      'Largest Invoice Default / Delay',
      `Simulates default or delay on largest single invoice #${raw.largestInvoiceNumber}.`,
      topInvDelayPaise,
      topInvDelayPaise,
      topInvDelayPaise > 0n
        ? `Largest invoice #${raw.largestInvoiceNumber} (₹${(Number(topInvDelayPaise) / 100).toFixed(2)}) delayed.`
        : 'Insufficient data: No active invoices.',
    ),
  );

  // Scenario F: 20% Outflow Surge
  const outflowSurgePaise = (totalOutflow * 20n) / 100n;
  scenarios.push(
    createScenario(
      'scenario_f_20pct_outflow_surge',
      '20% Operational Outflow Surge',
      'Simulates an unexpected 20% increase in operational expenses.',
      outflowSurgePaise,
      totalOutflow,
      totalOutflow > 0n
        ? `Unexpected 20% surge in outflows (+₹${(Number(outflowSurgePaise) / 100).toFixed(2)}).`
        : 'No recorded outflows to simulate surge.',
    ),
  );

  logger.info(`[RiskEngine] Generated 6 stress scenarios for business ${raw.businessId}`);

  return {
    risk: serializeRiskSummary(raw),
    scenarios,
  };
};

module.exports = {
  calculateInvoiceRisk,
  runStressScenarios,
  serializeRiskSummary,
  serializeStressScenario,
};
