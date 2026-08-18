// ─────────────────────────────────────────────────────────────
//  src/controllers/aiInsights.controller.js
//  HTTP controller for Authenticated Owner AI Financial Insights.
//
//  SECURITY & FINANCIAL INTEGRITY:
//  - Authenticated owner ONLY (req.user.id).
//  - Derived exclusively from canonical S42 financial engines.
//  - Strictly NO client-supplied financial metrics or prompt text.
//  - Hardcoded audience = 'OWNER'.
//  - Graceful fallback: Returns HTTP 200 with deterministic insights
//    if AI provider is unconfigured, times out, or fails guardrails.
// ─────────────────────────────────────────────────────────────
const businessService = require('../services/business.service');
const cashFlowService = require('../services/cashflow.service');
const riskService = require('../services/risk.service');
const diagnosticsService = require('../services/diagnostics.service');
const insightsService = require('../services/insights.service');
const { buildAiContext } = require('../services/aiContextBuilder');
const aiReasoningService = require('../services/aiReasoning.service');
const logger = require('../utils/logger');

// GET /api/v1/insights/ai
const getOwnerAiInsights = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { businessId, asOfDate } = req.query;

    // 1. Resolve Owner's Business Profile using established businessService methods
    let business = null;
    if (businessId) {
      business = await businessService.getBusinessById(userId, businessId);
    } else {
      const businesses = await businessService.listBusinesses(userId);
      if (!businesses || businesses.length === 0) {
        const err = new Error('No business profile found for this user');
        err.statusCode = 404;
        err.isOperational = true;
        throw err;
      }
      business = businesses[0];
    }

    const options = { businessId: business.id, asOfDate };

    // 2. Fetch Canonical Signals from Established Financial Engines
    const cfSummary = await cashFlowService.calculateCashFlow(userId, options);
    const riskSummary = await riskService.calculateInvoiceRisk(userId, options);
    const stressResult = await riskService.runStressScenarios(userId, options);

    // 3. Compute Deterministic Diagnostics & Grounded Insights
    const diagReport = diagnosticsService.evaluateDiagnosticRules(cfSummary, riskSummary, stressResult);
    const insightsReport = insightsService.generateStructuredInsights(diagReport);

    const inputData = {
      business,
      cashFlow: cfSummary,
      risk: riskSummary,
      stress: stressResult,
      insightsReport,
    };

    // 4. Invoke AI Reasoning Boundary (Hardcoded Audience: OWNER)
    const reasoningResult = await aiReasoningService.generateFinancialReasoning(inputData, 'OWNER');

    const generatedAt = new Date().toISOString();

    // 5. Success Path: Valid AI Reasoning Generated & Guardrail Approved
    if (reasoningResult.isAvailable && reasoningResult.isAiGenerated && !reasoningResult.fallbackToDeterministic) {
      logger.info(`[AiInsightsController] Served AI reasoning for business ${business.id}`);
      return res.status(200).json({
        success: true,
        source: 'AI',
        fallbackToDeterministic: false,
        data: {
          businessId: business.id,
          businessName: business.name,
          asOfDate: cfSummary.asOfDate,
          overallSeverity: diagReport.overallSeverity,
          reasoning: reasoningResult.reasoning,
          deterministicInsights: insightsReport.insights,
          generatedAt,
        },
      });
    }

    // 6. Fallback Path: AI Unavailable, Timed Out, or Guardrail Rejected -> Return Deterministic Fallback
    logger.info(
      `[AiInsightsController] Served deterministic fallback insights for business ${business.id} (Reason: ${
        reasoningResult.reason || 'AI unavailable'
      })`,
    );

    return res.status(200).json({
      success: true,
      source: 'DETERMINISTIC_FALLBACK',
      fallbackToDeterministic: true,
      data: {
        businessId: business.id,
        businessName: business.name,
        asOfDate: cfSummary.asOfDate,
        overallSeverity: diagReport.overallSeverity,
        deterministicInsights: insightsReport.insights,
        fallbackReason: reasoningResult.reason || 'AI reasoning layer unavailable',
        generatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getOwnerAiInsights,
};
