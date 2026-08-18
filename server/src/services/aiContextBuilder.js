// ─────────────────────────────────────────────────────────────
//  src/services/aiContextBuilder.js
//  Sanitized Context Builder & Anonymizer for AI Grounding.
//
//  SECURITY & PRIVACY INTEGRITY POLICY:
//  - Strict property ALLOWLIST filtering.
//  - NO raw invoice rows or transaction row arrays.
//  - NO GSTIN, PAN, email, phone, passwords, JWTs, or database secrets.
//  - Deterministic anonymization for customer names (Customer_A) & invoice numbers (Invoice_1).
//  - Strictly non-mutating.
// ─────────────────────────────────────────────────────────────

/**
 * Anonymization registry maps raw identifiers to consistent anonymized handles.
 */
const createAnonymizer = () => {
  const customerMap = new Map();
  const invoiceMap = new Map();
  let customerCount = 0;
  let invoiceCount = 0;

  const anonymizeCustomer = (name) => {
    if (!name || typeof name !== 'string') return null;
    const clean = name.trim();
    if (!clean) return null;
    if (!customerMap.has(clean)) {
      customerCount += 1;
      const handle = `Customer_${String.fromCharCode(64 + customerCount)}`; // Customer_A, Customer_B
      customerMap.set(clean, handle);
    }
    return customerMap.get(clean);
  };

  const anonymizeInvoice = (invNum) => {
    if (!invNum || typeof invNum !== 'string') return null;
    const clean = invNum.trim();
    if (!clean) return null;
    if (!invoiceMap.has(clean)) {
      invoiceCount += 1;
      const handle = `Invoice_${invoiceCount}`; // Invoice_1, Invoice_2
      invoiceMap.set(clean, handle);
    }
    return invoiceMap.get(clean);
  };

  return { anonymizeCustomer, anonymizeInvoice };
};

/**
 * Build a sanitized AI Context Payload using an explicit allowlist.
 *
 * @param {Object} data Input payload containing canonical outputs
 * @param {Object} [data.business] Raw/summary business profile
 * @param {Object} [data.cashFlow] Canonical cash flow summary
 * @param {Object} [data.risk] Canonical risk summary
 * @param {Object} [data.stress] Stress scenario outputs
 * @param {Object} [data.insightsReport] Grounded insights report
 * @param {string} [audience='OWNER'] Target audience ('OWNER' | 'LENDER')
 * @returns {Object} Sanitized, PII-free AiContextPayload
 */
const buildAiContext = (data = {}, audience = 'OWNER') => {
  const { anonymizeCustomer, anonymizeInvoice } = createAnonymizer();

  const rawBiz = data.business || {};
  const rawCF = data.cashFlow || {};
  const rawRisk = data.risk || {};
  const rawStress = data.stress || {};
  const rawInsights = data.insightsReport || {};

  // 1. Business Meta (Allowlist: sector, city, state ONLY. Exclude name, GSTIN, PAN, ownerId, PII)
  const businessMeta = {
    sector: rawBiz.sector || 'SERVICES',
    city: rawBiz.city || null,
    state: rawBiz.state || null,
  };

  // 2. Canonical Derived Signals (Allowlist: paise totals, BPS ratios, flags ONLY)
  const canonicalSignals = {
    totalInflowPaise: (rawCF.totalInflowPaise || '0').toString(),
    totalOutflowPaise: (rawCF.totalOutflowPaise || '0').toString(),
    netCashFlowPaise: (rawCF.netCashFlowPaise || '0').toString(),
    recordedClosingPositionPaise: (rawCF.recordedClosingPositionPaise || '0').toString(),
    workingCapitalPaise: (rawCF.workingCapitalPaise || '0').toString(),
    currentRatioBps: rawCF.currentRatioBps ?? null,
    overallSeverity: rawRisk.overallSeverity || 'NONE',
    totalOverduePaise: (rawRisk.totalOverduePaise || '0').toString(),
    overduePercentageBps: rawRisk.overduePercentageBps ?? null,
    customerConcentrationBps: rawRisk.customerConcentrationBps ?? null,
    invoiceConcentrationBps: rawRisk.invoiceConcentrationBps ?? null,
    hasNegativeCashFlowPressure: rawRisk.hasNegativeCashFlowPressure || false,
  };

  // 3. Stress Scenarios (Allowlist: id, name, baseline, stressed, impact, riskLevel)
  const rawScenarios = Array.isArray(rawStress.scenarios)
    ? rawStress.scenarios
    : Array.isArray(rawStress)
    ? rawStress
    : [];

  const stressScenarios = rawScenarios.map((sc) => ({
    id: sc.id,
    name: sc.name,
    baselineLedgerPositionPaise: (sc.baselineLedgerPositionPaise || '0').toString(),
    stressedLedgerPositionPaise: (sc.stressedLedgerPositionPaise || '0').toString(),
    cashImpactPaise: (sc.cashImpactPaise || '0').toString(),
    riskLevel: sc.riskLevel || 'LOW',
  }));

  // 4. Grounded Insights & Anonymized Evidence
  const rawInsightItems = Array.isArray(rawInsights.insights) ? rawInsights.insights : [];

  const insights = rawInsightItems.map((ins) => {
    const rawEv = ins.evidence || {};
    const sanitizedEvidence = { ...rawEv };

    let anonymizedCustomerName = null;
    let anonymizedInvoiceNumber = null;

    // Anonymize specific identity fields in evidence
    if (rawEv.largestCustomerName) {
      anonymizedCustomerName = anonymizeCustomer(rawEv.largestCustomerName);
      sanitizedEvidence.largestCustomerName = anonymizedCustomerName;
    }
    if (rawEv.largestInvoiceNumber) {
      anonymizedInvoiceNumber = anonymizeInvoice(rawEv.largestInvoiceNumber);
      sanitizedEvidence.largestInvoiceNumber = anonymizedInvoiceNumber;
    }

    let sanitizedExplanation = ins.explanation || '';
    if (rawEv.largestCustomerName && anonymizedCustomerName) {
      sanitizedExplanation = sanitizedExplanation.split(rawEv.largestCustomerName).join(anonymizedCustomerName);
    }
    if (rawEv.largestInvoiceNumber && anonymizedInvoiceNumber) {
      sanitizedExplanation = sanitizedExplanation.split(rawEv.largestInvoiceNumber).join(anonymizedInvoiceNumber);
    }

    return {
      ruleKey: ins.ruleKey,
      severity: ins.severity,
      title: ins.title,
      category: ins.category,
      evidence: sanitizedEvidence,
      explanation: sanitizedExplanation,
      businessImpact: ins.businessImpact,
      recommendedActions: Array.isArray(ins.recommendedActions) ? [...ins.recommendedActions] : [],
    };
  });

  return {
    targetAudience: audience === 'LENDER' ? 'LENDER' : 'OWNER',
    businessMeta,
    canonicalSignals,
    stressScenarios,
    insights,
    builtAt: new Date().toISOString(),
  };
};

module.exports = {
  buildAiContext,
  createAnonymizer,
};
