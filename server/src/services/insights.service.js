// ─────────────────────────────────────────────────────────────
//  src/services/insights.service.js
//  Grounded Financial Insights Engine.
//
//  FINANCIAL INTEGRITY & BOUNDARY RULES:
//  - Consumes already-computed diagnostic results from diagnostics.service.js.
//  - Strictly NO duplicate arithmetic or independent financial calculations.
//  - 100% deterministic & evidence-grounded — zero LLM/AI SDK, zero randomness.
//  - Recommendations are framed exclusively as human-review actions.
//  - Input diagnostic objects are NEVER mutated.
// ─────────────────────────────────────────────────────────────
const logger = require('../utils/logger');
const { bpsToPercentStr } = require('./diagnostics.service');

const INSIGHT_ENGINE_NAME = 'S42 Financial Diagnostics Engine';

/**
 * Category mapping for diagnostic rules.
 */
const RULE_CATEGORIES = {
  NEGATIVE_CASH_FLOW: 'LIQUIDITY',
  HIGH_CUSTOMER_CONCENTRATION: 'CONCENTRATION',
  HIGH_SINGLE_INVOICE_CONCENTRATION: 'CONCENTRATION',
  OVERDUE_RECEIVABLE_EXPOSURE: 'RECEIVABLES',
  CURRENT_RATIO_PRESSURE: 'WORKING_CAPITAL',
  STRESS_VULNERABILITY: 'STRESS_RESILIENCE',
};

/**
 * Generate a single structured insight object from a triggered diagnostic rule.
 *
 * @param {Object} rule Triggered diagnostic rule object
 * @param {string} engineVersion Diagnostic engine version
 * @returns {Object} Structured insight object
 */
const buildInsightFromRule = (rule, engineVersion = '1.0.0') => {
  const ruleKey = rule.ruleKey;
  const category = RULE_CATEGORIES[ruleKey] || 'FINANCIAL_HEALTH';
  const evidence = rule.evidence ? { ...rule.evidence } : {};

  let businessImpact = '';
  let recommendedActions = [];

  switch (ruleKey) {
    case 'NEGATIVE_CASH_FLOW':
      businessImpact =
        'Operating cash deficit depletes working capital and increases reliance on external short-term funding.';
      recommendedActions = [
        'Review major outflow categories to identify discretionary expenditures.',
        'Investigate upcoming payment commitments and prioritize essential operational payments.',
        'Evaluate short-term invoice discounting options to accelerate cash inflows.',
      ];
      break;

    case 'HIGH_CUSTOMER_CONCENTRATION':
      businessImpact =
        'Revenue stream is highly vulnerable to payment delays or default from a single major client.';
      recommendedActions = [
        'Consider customer diversification strategies for upcoming contracts.',
        `Review payment terms and credit limits for ${evidence.largestCustomerName || 'major clients'}.`,
        'Monitor receivable aging for key accounts on a weekly basis.',
      ];
      break;

    case 'HIGH_SINGLE_INVOICE_CONCENTRATION':
      businessImpact =
        'A single delayed invoice milestone can significantly impact short-term liquidity.';
      recommendedActions = [
        `Monitor milestone completion and delivery proof for Invoice #${evidence.largestInvoiceNumber || 'Top Invoice'}.`,
        'Establish proactive payment follow-up reminders before the due date.',
        'Evaluate early payment incentives or partial settlement options.',
      ];
      break;

    case 'OVERDUE_RECEIVABLE_EXPOSURE':
      businessImpact =
        'Tied-up capital in overdue receivables restricts available working capital and increases bad debt risk.';
      recommendedActions = [
        'Prioritize collection outreach for accounts past their due date.',
        'Consider structured payment plans or settlement agreements for overdue accounts.',
        'Review credit terms for clients with persistent overdue balances.',
      ];
      break;

    case 'CURRENT_RATIO_PRESSURE':
      businessImpact =
        'Short-term liabilities exceed short-term liquid receivables, indicating working-capital deficit.';
      recommendedActions = [
        'Review upcoming payables schedule and prioritize critical vendor payments.',
        'Accelerate collection of active receivable invoices.',
        'Negotiate extended vendor payment terms to align with cash inflows.',
      ];
      break;

    case 'STRESS_VULNERABILITY':
      businessImpact =
        'Hypothetical payment delays or cost spikes would erode cash reserves into deficit.';
      recommendedActions = [
        'Evaluate liquidity buffers to withstand potential 10-30 day payment delays.',
        'Consider establishing standby credit or overdraft facilities for emergency liquidity.',
        'Review operational expenditure flexibility under stress conditions.',
      ];
      break;

    default:
      businessImpact = 'Identified financial indicator requiring management attention.';
      recommendedActions = ['Review financial management practices and monitor cash flow trends.'];
      break;
  }

  return {
    id: `insight_${ruleKey}`,
    ruleKey,
    severity: rule.severity,
    title: rule.title,
    category,
    evidence,
    explanation: rule.explanation,
    businessImpact,
    recommendedActions,
    source: {
      engine: INSIGHT_ENGINE_NAME,
      engineVersion: engineVersion || '1.0.0',
    },
  };
};

/**
 * Pure function converting diagnostic report into structured, evidence-grounded insights.
 *
 * @param {Object} diagnosticReport Output from diagnostics.service.js
 * @returns {Object} Structured insights report
 */
const generateStructuredInsights = (diagnosticReport) => {
  if (!diagnosticReport) {
    return {
      overallSeverity: 'NONE',
      insightCount: 0,
      insights: [],
    };
  }

  const triggered = diagnosticReport.triggeredRules || [];
  const engineVersion = diagnosticReport.engineVersion || '1.0.0';

  const insights = triggered.map((rule) => buildInsightFromRule(rule, engineVersion));

  const result = {
    businessId: diagnosticReport.businessId,
    businessName: diagnosticReport.businessName,
    asOfDate: diagnosticReport.asOfDate,
    overallSeverity: diagnosticReport.overallSeverity || 'NONE',
    insightCount: insights.length,
    insights,
    source: {
      engine: INSIGHT_ENGINE_NAME,
      engineVersion,
    },
  };

  logger.info(
    `[InsightsEngine] Generated ${insights.length} grounded financial insight(s) for business ${diagnosticReport.businessId}`,
  );

  return result;
};

module.exports = {
  generateStructuredInsights,
  buildInsightFromRule,
  INSIGHT_ENGINE_NAME,
};
