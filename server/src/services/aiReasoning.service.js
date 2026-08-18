// ─────────────────────────────────────────────────────────────
//  src/services/aiReasoning.service.js
//  Provider-Neutral AI Reasoning Service & Abstraction Boundary.
//
//  FINANCIAL INTEGRITY & PROVIDER NEUTRALITY POLICY:
//  - Decoupled from specific LLM vendors (OpenAI, Gemini, etc.).
//  - Returns controlled unavailable state if provider is unconfigured.
//  - Zero production fake/mock AI responses.
//  - Interoperates with aiContextBuilder and aiGuardrail.
//  - Safe diagnostic logging — NO raw prompt logging or key exposure.
// ─────────────────────────────────────────────────────────────
const logger = require('../utils/logger');
const { buildAiContext } = require('./aiContextBuilder');
const { validateAiOutput } = require('./aiGuardrail');

const { GeminiProvider } = require('./providers/gemini.provider');

const DEFAULT_DISCLAIMER =
  'AI-synthesized reasoning based on verified deterministic financial signals. For human decision-support review only.';

/**
 * Registry for LLM Providers.
 */
class AiProviderRegistry {
  constructor() {
    this.providers = new Map();
    this.activeProviderName = process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : null);
  }

  registerProvider(name, providerInstance) {
    this.providers.set(name.toLowerCase(), providerInstance);
    logger.info(`[AiReasoningService] Registered AI provider '${name}'`);
  }

  getActiveProvider() {
    const activeName = process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : null);
    if (!activeName) return null;
    const provider = this.providers.get(activeName.toLowerCase());
    if (provider && provider.isConfigured()) {
      return provider;
    }
    return null;
  }
}

const providerRegistry = new AiProviderRegistry();

// Automatically register default GeminiProvider instance
providerRegistry.registerProvider('gemini', new GeminiProvider());

/**
 * Generate AI financial reasoning from canonical digital twin outputs.
 *
 * @param {Object} rawData Input financial data (cashFlow, risk, stress, insightsReport)
 * @param {string} [audience='OWNER'] Target audience ('OWNER' | 'LENDER')
 * @returns {Promise<Object>} Grounded reasoning report or controlled fallback state
 */
const generateFinancialReasoning = async (rawData = {}, audience = 'OWNER') => {
  // 1. Build Sanitized & Anonymized AI Context
  const context = buildAiContext(rawData, audience);

  // 2. Resolve Active LLM Provider
  const provider = providerRegistry.getActiveProvider();

  if (!provider) {
    logger.info('[AiReasoningService] No AI provider configured; returning controlled unavailable state');
    return {
      isAvailable: false,
      reason: 'AI_PROVIDER_NOT_CONFIGURED',
      fallbackToDeterministic: true,
      contextSummary: {
        audience: context.targetAudience,
        overallSeverity: context.canonicalSignals.overallSeverity,
        insightCount: context.insights.length,
      },
    };
  }

  // 3. Provider Invocation with Guardrail Validation
  try {
    const rawResponse = await provider.generateReasoning(context);

    // Validate LLM Output against Deterministic Guardrails
    const validation = validateAiOutput(rawResponse, context);

    if (!validation.isValid) {
      logger.warn(`[AiReasoningService] Guardrail rejected AI response: ${validation.reason}`);
      return {
        isAvailable: false,
        reason: `GUARDRAIL_VALIDATION_FAILED: ${validation.reason}`,
        fallbackToDeterministic: true,
      };
    }

    logger.info(`[AiReasoningService] Successfully generated & validated AI reasoning for ${audience}`);

    return {
      isAvailable: true,
      isAiGenerated: true,
      reasoning: validation.validatedOutput,
      builtAt: new Date().toISOString(),
    };
  } catch (err) {
    logger.error(`[AiReasoningService] LLM provider error: ${err.message}`);
    return {
      isAvailable: false,
      reason: `PROVIDER_ERROR: ${err.message}`,
      fallbackToDeterministic: true,
    };
  }
};

module.exports = {
  generateFinancialReasoning,
  providerRegistry,
  DEFAULT_DISCLAIMER,
};
