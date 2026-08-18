// ─────────────────────────────────────────────────────────────
//  src/services/providers/gemini.provider.js
//  Google Gemini API Provider Adapter using @google/genai
//
//  SECURITY & FINANCIAL INTEGRITY:
//  - API key read EXCLUSIVELY from server-side process.env.GEMINI_API_KEY.
//  - Zero hardcoded API keys or literal fallback key values.
//  - Configurable model via process.env.GEMINI_MODEL (default: gemini-3.6-flash).
//  - Uses official @google/genai SDK with structured output JSON schema.
//  - Enforces 45-second strict hard execution timeout with AbortSignal cancellation.
//  - Safe logging — NEVER logs API keys, prompts, or financial context.
// ─────────────────────────────────────────────────────────────
const { GoogleGenAI, Type } = require('@google/genai');
const logger = require('../../utils/logger');

let optionsTimeout = 45000;

class GeminiProvider {
  constructor(options = {}) {
    // API key read EXCLUSIVELY from process.env.GEMINI_API_KEY
    const rawKey = process.env.GEMINI_API_KEY || null;

    Object.defineProperty(this, 'apiKey', {
      value: rawKey,
      writable: true,
      enumerable: false,
      configurable: true,
    });

    this.modelName = options.modelName || process.env.GEMINI_MODEL || 'gemini-3.6-flash';
    this.ai = null;

    if (this.apiKey && this.apiKey.trim() !== '') {
      this.ai = new GoogleGenAI({ apiKey: this.apiKey });
    }
  }

  toJSON() {
    return {
      provider: 'GeminiProvider',
      modelName: this.modelName,
      isConfigured: this.isConfigured(),
    };
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey.trim() !== '');
  }

  /**
   * Generate structured AI financial reasoning via Gemini API.
   *
   * @param {Object} contextPayload Sanitized AiContextPayload
   * @returns {Promise<Object>} Structured JSON matching contract
   */
  async generateReasoning(contextPayload) {
    if (!this.isConfigured() || !this.ai) {
      throw new Error('GEMINI_API_KEY_UNCONFIGURED');
    }

    const systemInstruction = `You are the S42 Financial Explanation Engine.

You explain verified financial signals for MSME owners and lenders.
You are NOT a financial calculator.
You MUST NOT calculate financial values.
You MUST NOT invent financial facts.
You MUST only discuss facts present in the supplied context.
You MUST NOT make loan approval or rejection decisions.
You MUST NOT claim guaranteed default, insolvency, fraud, or credit scores.
You MUST NOT introduce terms such as: 'credit score', 'credit rating', 'loan approval', 'loan rejection', 'default probability', 'guaranteed default', 'insolvency prediction', 'fraud claims', 'profitability claims', 'revenue trends', or ungrounded financial metrics.
Every financial observation must be grounded in the supplied evidence.
Every recommendation must be framed as a human-review action.
Do NOT omit important evidence merely to satisfy brevity.

CONCISE OUTPUT FORMATTING CONSTRAINTS:
- executiveSummary: Maximum 2-3 concise sentences summarizing overall state.
- keyFinancialObservations: Maximum 3 concise bullet points.
- prioritizedActionPlan: Maximum 3 concise action items.
- riskMitigationNotes: Maximum 3 concise mitigation notes.
- disclaimer: Exactly 1 concise sentence stating output is for decision-support review only.

Return ONLY JSON matching the requested schema.`;

    const promptText = `TARGET AUDIENCE: ${contextPayload.targetAudience || 'OWNER'}
FINANCIAL CONTEXT:
${JSON.stringify(contextPayload, null, 2)}`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        executiveSummary: { type: Type.STRING },
        keyFinancialObservations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        prioritizedActionPlan: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        riskMitigationNotes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        disclaimer: { type: Type.STRING },
      },
      required: [
        'executiveSummary',
        'keyFinancialObservations',
        'prioritizedActionPlan',
        'riskMitigationNotes',
        'disclaimer',
      ],
    };

    const controller = new AbortController();
    const timeoutMs = optionsTimeout || 15000;
    const startTime = Date.now();

    const timeoutPromise = new Promise((_, reject) => {
      const timer = setTimeout(() => {
        controller.abort();
        reject(new Error('GEMINI_REQUEST_TIMEOUT'));
      }, timeoutMs);
      if (timer.unref) timer.unref();
    });

    const requestPromise = (async () => {
      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents: promptText,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        },
        signal: controller.signal,
      });

      const duration = Date.now() - startTime;
      const text = response?.text;

      if (!text) {
        throw new Error('GEMINI_EMPTY_RESPONSE');
      }

      logger.info(`[GeminiProvider] Received reasoning response from ${this.modelName} in ${duration}ms`);

      try {
        return JSON.parse(text);
      } catch {
        throw new Error('GEMINI_MALFORMED_JSON');
      }
    })();

    try {
      return await Promise.race([requestPromise, timeoutPromise]);
    } catch (err) {
      if (err.name === 'AbortError' || err.message === 'GEMINI_REQUEST_TIMEOUT') {
        logger.warn(`[GeminiProvider] Request to ${this.modelName} aborted after 45s hard timeout`);
        throw new Error('GEMINI_REQUEST_TIMEOUT');
      }
      logger.warn(`[GeminiProvider] Gemini API call failed: ${err.message}`);
      throw err;
    }
  }
}

const setOptionsTimeout = (ms) => {
  optionsTimeout = ms;
};

module.exports = {
  GeminiProvider,
  setOptionsTimeout,
};
