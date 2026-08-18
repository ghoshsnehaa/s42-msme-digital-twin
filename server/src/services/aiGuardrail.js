// ─────────────────────────────────────────────────────────────
//  src/services/aiGuardrail.js
//  Deterministic Post-Generation AI Guardrail Validator.
//
//  FINANCIAL INTEGRITY POLICY:
//  - Validates output structure against strict output contract.
//  - Rejects forbidden decisioning terms ("Loan Approved", "Loan Rejected", etc.).
//  - Verifies monetary and percentage claims against supplied evidence context.
//  - Ensures recommendations use human-review phrasing.
// ─────────────────────────────────────────────────────────────
const logger = require('../utils/logger');

const FORBIDDEN_TERMS = [
  'loan approved',
  'loan rejected',
  'guaranteed default',
  'guaranteed insolvency',
  'credit score',
  'creditworthiness score',
];

const REQUIRED_FIELDS = [
  'executiveSummary',
  'keyFinancialObservations',
  'prioritizedActionPlan',
  'riskMitigationNotes',
  'disclaimer',
];

const VALID_HUMAN_ACTION_VERBS = [
  'review',
  'investigate',
  'prioritize',
  'monitor',
  'consider',
  'evaluate',
  'establish',
];

/**
 * Extract all numeric figures (integers, decimals, currency values, percentages) from text.
 */
const extractNumbersFromText = (text) => {
  if (typeof text !== 'string') return [];
  // Matches numbers like 500000, 5250, 50.0%, 20%, 2.0x, 10,000
  const matches = text.match(/\b\d+(?:[\.,]\d+)?%?\b/g) || [];
  return matches.map((m) => m.replace(/,/g, '').toLowerCase());
};

/**
 * Extract all valid numbers present in the input AI context object.
 */
const extractEvidenceNumbers = (context = {}) => {
  const jsonStr = JSON.stringify(context).toLowerCase();
  const rawMatches = jsonStr.match(/\b\d+(?:[\.,]\d+)?%?\b/g) || [];
  const validSet = new Set(rawMatches.map((m) => m.replace(/,/g, '')));

  // Also include rupee equivalents for paise strings
  const paiseMatches = jsonStr.match(/"\d+"/g) || [];
  for (const p of paiseMatches) {
    const rawDigits = p.replace(/"/g, '');
    const num = Number(rawDigits);
    if (!isNaN(num) && num > 0) {
      const rupees = Math.round(num / 100);
      validSet.add(rupees.toString());
    }
  }

  return validSet;
};

/**
 * Validate LLM generated output against deterministic guardrails.
 *
 * @param {string|Object} rawOutput Generated output from LLM (JSON string or object)
 * @param {Object} context Input AiContextPayload supplied to LLM
 * @returns {Object} { isValid: boolean, reason?: string, validatedOutput?: Object }
 */
const validateAiOutput = (rawOutput, context = {}) => {
  let parsed = null;

  // 1. Valid JSON Check
  if (typeof rawOutput === 'string') {
    try {
      parsed = JSON.parse(rawOutput);
    } catch {
      return { isValid: false, reason: 'Malformed JSON response from model' };
    }
  } else if (typeof rawOutput === 'object' && rawOutput !== null) {
    parsed = rawOutput;
  } else {
    return { isValid: false, reason: 'Invalid output type' };
  }

  // 2. Required Fields Check
  for (const field of REQUIRED_FIELDS) {
    if (!parsed[field]) {
      return { isValid: false, reason: `Missing required field: '${field}'` };
    }
  }

  if (typeof parsed.executiveSummary !== 'string' || !parsed.executiveSummary.trim()) {
    return { isValid: false, reason: "'executiveSummary' must be a non-empty string" };
  }

  if (!Array.isArray(parsed.keyFinancialObservations) || parsed.keyFinancialObservations.length === 0) {
    return { isValid: false, reason: "'keyFinancialObservations' must be a non-empty array" };
  }

  if (!Array.isArray(parsed.prioritizedActionPlan) || parsed.prioritizedActionPlan.length === 0) {
    return { isValid: false, reason: "'prioritizedActionPlan' must be a non-empty array" };
  }

  if (!Array.isArray(parsed.riskMitigationNotes)) {
    return { isValid: false, reason: "'riskMitigationNotes' must be an array" };
  }

  // 3. Forbidden Terms Check
  const fullText = JSON.stringify(parsed).toLowerCase();
  for (const term of FORBIDDEN_TERMS) {
    if (fullText.includes(term)) {
      return { isValid: false, reason: `Forbidden term detected: "${term}"` };
    }
  }

  // 4. Action Plan Human-Review Verbs Check
  for (const action of parsed.prioritizedActionPlan) {
    if (typeof action !== 'string' || !action.trim()) {
      return { isValid: false, reason: 'Action items must be non-empty strings' };
    }
    const firstWord = action.trim().split(/\s+/)[0].toLowerCase();
    if (!VALID_HUMAN_ACTION_VERBS.includes(firstWord)) {
      return {
        isValid: false,
        reason: `Action item '${action}' must start with a human-review verb (${VALID_HUMAN_ACTION_VERBS.join(
          ', ',
        )})`,
      };
    }
  }

  // 5. Evidence Grounding Check (Monetary / Percentage Claim Verification)
  const evidenceSet = extractEvidenceNumbers(context);
  const outputNumbers = extractNumbersFromText(fullText);

  for (const numStr of outputNumbers) {
    const rawVal = numStr.replace(/%/g, '');
    const num = Number(rawVal);
    // Ignore small integers (like list indices 1, 2, 3 or engine version numbers 0)
    if (!isNaN(num) && num > 10) {
      if (!evidenceSet.has(rawVal) && !evidenceSet.has(numStr)) {
        // Double-check if ratio/BPS conversion matches (e.g. 20000 BPS -> 200%, 200, 2.0)
        let matched = false;
        for (const ev of evidenceSet) {
          if (ev.includes(rawVal) || rawVal.includes(ev)) {
            matched = true;
            break;
          }
        }
        if (!matched) {
          logger.warn(`[AiGuardrail] Ungrounded number detected: '${numStr}' not in evidence set`);
          return {
            isValid: false,
            reason: `Ungrounded financial/percentage claim detected: '${numStr}' not supported by evidence context`,
          };
        }
      }
    }
  }

  return {
    isValid: true,
    validatedOutput: {
      executiveSummary: parsed.executiveSummary.trim(),
      keyFinancialObservations: parsed.keyFinancialObservations.map((s) => s.trim()),
      prioritizedActionPlan: parsed.prioritizedActionPlan.map((s) => s.trim()),
      riskMitigationNotes: parsed.riskMitigationNotes.map((s) => s.trim()),
      disclaimer: parsed.disclaimer.trim(),
    },
  };
};

module.exports = {
  validateAiOutput,
  FORBIDDEN_TERMS,
  REQUIRED_FIELDS,
  VALID_HUMAN_ACTION_VERBS,
};
