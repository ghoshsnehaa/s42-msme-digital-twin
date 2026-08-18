// ─────────────────────────────────────────────────────────────
//  src/services/diagnostics.service.js
//  Deterministic Financial Health Diagnostic Engine.
//
//  FINANCIAL INTEGRITY & ARCHITECTURAL BOUNDARY:
//  - Consumes already-computed canonical signals from cashflow.service.js & risk.service.js.
//  - Strictly NO duplicate arithmetic or recalculation of financial numbers.
//  - Pure deterministic rule evaluation — zero LLM/AI, zero randomness, zero external network calls.
//  - Keeps monetary values as integer paise (strings at JSON boundary).
//  - Reproducible: Same inputs produce identical diagnostic outputs.
// ─────────────────────────────────────────────────────────────
const logger = require('../utils/logger');
const cashFlowService = require('./cashflow.service');
const riskService = require('./risk.service');

const DIAGNOSTIC_ENGINE_VERSION = '1.0.0';

const SEVERITY_PRECEDENCE = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  NONE: 0,
};

/**
 * Determine overall severity from triggered rules using strict precedence.
 */
const calculateOverallSeverity = (triggeredRules = []) => {
  if (!triggeredRules || triggeredRules.length === 0) return 'NONE';

  let highest = 'NONE';
  for (const rule of triggeredRules) {
    if ((SEVERITY_PRECEDENCE[rule.severity] || 0) > (SEVERITY_PRECEDENCE[highest] || 0)) {
      highest = rule.severity;
    }
  }
  return highest;
};

/**
 * Helper to convert Basis Points (BPS) to percentage string (e.g. 5000 -> "50.0%")
 */
const bpsToPercentStr = (bps) => {
  if (bps === null || bps === undefined) return '0.0%';
  return `${(Number(bps) / 100).toFixed(1)}%`;
};

/**
 * Pure evaluation of the 6 deterministic financial diagnostic rules against computed signals.
 *
 * @param {Object} cf Canonical cash flow summary (from cashflow.service.js)
 * @param {Object} risk Canonical invoice risk summary (from risk.service.js)
 * @param {Object} stress Scenarios result (from risk.service.js)
 * @returns {Object} Diagnostic evaluation report
 */
const evaluateDiagnosticRules = (cf, risk, stress) => {
  const evaluatedRules = [];

  // Parse string BigInts from canonical services safely
  const netCashFlowPaise = BigInt(cf.netCashFlowPaise || '0');
  const totalPayablesPaise = BigInt(cf.totalPayablesPaise || '0');

  // ─────────────────────────────────────────────────────────────
  // RULE 1 — NEGATIVE CASH FLOW
  // ─────────────────────────────────────────────────────────────
  const rule1Triggered = netCashFlowPaise < 0n;
  evaluatedRules.push({
    ruleKey: 'NEGATIVE_CASH_FLOW',
    severity: 'HIGH',
    title: 'Negative Recorded Cash Flow',
    triggered: rule1Triggered,
    evidence: {
      netCashFlowPaise: cf.netCashFlowPaise,
      totalInflowPaise: cf.totalInflowPaise,
      totalOutflowPaise: cf.totalOutflowPaise,
    },
    explanation:
      'Recorded outflows exceed recorded inflows over the evaluated period, resulting in a deficit net cash flow.',
    recommendation:
      'Examine major outflow categories and review upcoming payment commitments to prevent worsening cash depletion.',
  });

  // ─────────────────────────────────────────────────────────────
  // RULE 2 — HIGH CUSTOMER CONCENTRATION
  // ─────────────────────────────────────────────────────────────
  const customerBps = risk.customerConcentrationBps;
  const rule2Triggered = customerBps !== null && customerBps !== undefined && customerBps >= 5000;
  evaluatedRules.push({
    ruleKey: 'HIGH_CUSTOMER_CONCENTRATION',
    severity: 'HIGH',
    title: 'High Customer Concentration',
    triggered: rule2Triggered,
    evidence: {
      customerConcentrationBps: customerBps ?? null,
      largestCustomerName: risk.largestCustomerName || null,
      largestCustomerExposurePaise: risk.largestCustomerExposurePaise || '0',
    },
    explanation: `High customer concentration: Largest customer '${
      risk.largestCustomerName || 'Top Customer'
    }' represents ${bpsToPercentStr(customerBps)} of total outstanding receivables.`,
    recommendation:
      'Reduce revenue dependency by diversifying the customer base and establishing proactive credit/payment term reviews with major clients.',
  });

  // ─────────────────────────────────────────────────────────────
  // RULE 3 — HIGH SINGLE-INVOICE CONCENTRATION
  // ─────────────────────────────────────────────────────────────
  const invoiceBps = risk.invoiceConcentrationBps;
  const rule3Triggered = invoiceBps !== null && invoiceBps !== undefined && invoiceBps >= 5000;
  evaluatedRules.push({
    ruleKey: 'HIGH_SINGLE_INVOICE_CONCENTRATION',
    severity: 'MEDIUM',
    title: 'High Single-Invoice Concentration',
    triggered: rule3Triggered,
    evidence: {
      invoiceConcentrationBps: invoiceBps ?? null,
      largestInvoiceNumber: risk.largestInvoiceNumber || null,
      largestInvoiceExposurePaise: risk.largestInvoiceExposurePaise || '0',
    },
    explanation: `High single-invoice concentration: Invoice #${
      risk.largestInvoiceNumber || 'Top Invoice'
    } represents ${bpsToPercentStr(invoiceBps)} of total outstanding receivables.`,
    recommendation:
      'Monitor milestone delivery and collection progress on this key invoice closely to prevent single-event liquidity bottlenecks.',
  });

  // ─────────────────────────────────────────────────────────────
  // RULE 4 — OVERDUE RECEIVABLE EXPOSURE
  // ─────────────────────────────────────────────────────────────
  const overdueBps = risk.overduePercentageBps;
  const rule4Triggered = overdueBps !== null && overdueBps !== undefined && overdueBps >= 2500;
  const rule4Severity = overdueBps >= 5000 ? 'HIGH' : 'MEDIUM';
  evaluatedRules.push({
    ruleKey: 'OVERDUE_RECEIVABLE_EXPOSURE',
    severity: rule4Severity,
    title: 'Overdue Receivable Exposure',
    triggered: rule4Triggered,
    evidence: {
      overduePercentageBps: overdueBps ?? null,
      totalOverduePaise: risk.totalOverduePaise || '0',
      overdueCount: risk.overdueCount || 0,
    },
    explanation: `Overdue receivable exposure: ${bpsToPercentStr(overdueBps)} of total receivables are past their due date across ${
      risk.overdueCount || 0
    } active invoice(s).`,
    recommendation:
      'Prioritize collection follow-ups on overdue receivable accounts and implement structured payment reminders or settlement plans.',
  });

  // ─────────────────────────────────────────────────────────────
  // RULE 5 — CURRENT RATIO PRESSURE
  // ─────────────────────────────────────────────────────────────
  // Triggers ONLY when payables exist (> 0) and ratio < 1.0x (10000 BPS)
  const ratioBps = cf.currentRatioBps;
  const rule5Triggered =
    totalPayablesPaise > 0n && ratioBps !== null && ratioBps !== undefined && ratioBps < 10000;
  evaluatedRules.push({
    ruleKey: 'CURRENT_RATIO_PRESSURE',
    severity: 'HIGH',
    title: 'Current Ratio Working-Capital Pressure',
    triggered: rule5Triggered,
    evidence: {
      currentRatioBps: ratioBps ?? null,
      totalReceivablesPaise: cf.totalReceivablesPaise,
      totalPayablesPaise: cf.totalPayablesPaise,
    },
    explanation:
      'Current ratio pressure: Outstanding receivables are insufficient relative to outstanding payables (current ratio below 1.0x).',
    recommendation:
      'Review near-term payables obligations, accelerate receivable collections, and negotiate extended vendor terms to restore liquidity safety.',
  });

  // ─────────────────────────────────────────────────────────────
  // RULE 6 — STRESS VULNERABILITY
  // ─────────────────────────────────────────────────────────────
  const scenarios = stress?.scenarios || [];
  const vulnerableScenarios = scenarios.filter(
    (sc) => BigInt(sc.stressedLedgerPositionPaise || '0') < 0n,
  );
  const rule6Triggered = vulnerableScenarios.length > 0;
  evaluatedRules.push({
    ruleKey: 'STRESS_VULNERABILITY',
    severity: 'HIGH',
    title: 'Stress Scenario Vulnerability',
    triggered: rule6Triggered,
    evidence: {
      vulnerableScenarioCount: vulnerableScenarios.length,
      vulnerableScenarios: vulnerableScenarios.map((sc) => ({
        id: sc.id,
        name: sc.name,
        baselineLedgerPositionPaise: sc.baselineLedgerPositionPaise,
        stressedLedgerPositionPaise: sc.stressedLedgerPositionPaise,
        cashImpactPaise: sc.cashImpactPaise,
      })),
    },
    explanation: `Stress vulnerability: ${vulnerableScenarios.length} what-if stress scenario(s) (e.g. '${
      vulnerableScenarios[0]?.name || 'Scenario'
    }') result in a negative cash position.`,
    recommendation:
      'Review liquidity resilience under delay assumptions and establish standby credit facilities or invoice discounting options.',
  });

  // Filter triggered rules
  const triggeredRules = evaluatedRules.filter((r) => r.triggered);
  const overallSeverity = calculateOverallSeverity(triggeredRules);

  return {
    businessId: cf.businessId,
    businessName: cf.businessName,
    asOfDate: cf.asOfDate,
    engineVersion: DIAGNOSTIC_ENGINE_VERSION,
    overallSeverity,
    ruleCount: triggeredRules.length,
    triggeredRules,
    allEvaluatedRules: evaluatedRules,
  };
};

/**
 * Calculate deterministic financial diagnostics for a business.
 * Orchestrates canonical calls to cashflow.service.js and risk.service.js.
 *
 * @param {string} userId Authenticated user ID
 * @param {Object} options Options containing optional businessId / asOfDate
 */
const runDiagnostics = async (userId, options = {}) => {
  // Fetch canonical outputs from established financial engines
  const cfSummary = await cashFlowService.calculateCashFlow(userId, options);
  const riskSummary = await riskService.calculateInvoiceRisk(userId, options);
  const stressResult = await riskService.runStressScenarios(userId, options);

  const report = evaluateDiagnosticRules(cfSummary, riskSummary, stressResult);

  const result = {
    ...report,
    generatedAt: new Date().toISOString(),
  };

  logger.info(
    `[DiagnosticEngine] Executed diagnostics for business ${result.businessId}: Severity ${result.overallSeverity} (${result.ruleCount} rule(s) triggered)`,
  );

  return result;
};

module.exports = {
  runDiagnostics,
  evaluateDiagnosticRules,
  calculateOverallSeverity,
  bpsToPercentStr,
  DIAGNOSTIC_ENGINE_VERSION,
};
