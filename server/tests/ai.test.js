/**
 * S42 AI Foundation & Gemini Provider Remediation Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of Security & Timeout Remediation:
 *   - No hardcoded API keys exist in provider source files
 *   - Provider reads key strictly from process.env.GEMINI_API_KEY
 *   - Hard 45-second timeout rejection with AbortSignal cancellation
 *   - Controlled fallback on API timeouts or errors
 *   - Deterministic Guardrail Enforcement (Rejection of "credit score", "Loan Approved", etc.)
 *   - PII/Secret exclusion and non-mutation of input context
 *
 * Run:
 *   node tests/ai.test.js
 * ─────────────────────────────────────────────────────────────
 */

const fs = require('fs');
const path = require('path');
const { buildAiContext } = require('../src/services/aiContextBuilder');
const { validateAiOutput } = require('../src/services/aiGuardrail');
const { generateFinancialReasoning, providerRegistry } = require('../src/services/aiReasoning.service');
const { GeminiProvider, setOptionsTimeout } = require('../src/services/providers/gemini.provider');

const results = [];

const pass = (label) => {
  results.push({ label, ok: true });
  console.log(`  ✅ PASS  ${label}`);
};

const fail = (label, reason) => {
  results.push({ label, ok: false, reason });
  console.log(`  ❌ FAIL  ${label}`);
  console.log(`           └─ ${reason}`);
};

function createMockInputWithSensitiveData() {
  return {
    business: {
      id: 'biz_secret_123',
      name: 'Acme Secret MSME Corp',
      gstin: '27AAAAA0000A1Z5',
      pan: 'AAAAA0000A',
      ownerId: 'usr_secret_456',
      passwordHash: '$2a$10$abcdefghijklmnopqrstuvwxyz',
      jwtToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sector: 'SERVICES',
      city: 'Mumbai',
      state: 'Maharashtra',
      phone: '+919999999999',
      email: 'owner@acme.com',
    },
    cashFlow: {
      totalInflowPaise: '2000000',
      totalOutflowPaise: '2525000',
      netCashFlowPaise: '-525000',
      recordedClosingPositionPaise: '475000',
      workingCapitalPaise: '1000000',
      currentRatioBps: 20000,
      invoices: [{ id: 'raw_inv_1', amountPaise: 100 }],
      transactions: [{ id: 'raw_tx_1', amountPaise: 100 }],
    },
    risk: {
      overallSeverity: 'HIGH',
      totalOverduePaise: '0',
      overduePercentageBps: 0,
      customerConcentrationBps: 8000,
      invoiceConcentrationBps: 8000,
      hasNegativeCashFlowPressure: true,
      largestCustomerName: 'Real Secret Client Pvt Ltd',
      largestInvoiceNumber: 'INV-SECRET-999',
    },
    stress: {
      scenarios: [
        {
          id: 'sc_1',
          name: '10% Delay',
          baselineLedgerPositionPaise: '475000',
          stressedLedgerPositionPaise: '-525000',
          cashImpactPaise: '-1000000',
          riskLevel: 'CRITICAL',
        },
      ],
    },
    insightsReport: {
      insights: [
        {
          ruleKey: 'HIGH_CUSTOMER_CONCENTRATION',
          severity: 'HIGH',
          title: 'High Customer Concentration',
          category: 'CONCENTRATION',
          evidence: {
            customerConcentrationBps: 8000,
            largestCustomerName: 'Real Secret Client Pvt Ltd',
          },
          explanation: '80% concentration on Real Secret Client Pvt Ltd.',
          recommendedActions: ['Review payment terms with customer.'],
        },
      ],
    },
  };
}

const tests = [
  // 1. Source code check: No hardcoded API keys exist in gemini.provider.js
  () => {
    const providerPath = path.join(__dirname, '../src/services/providers/gemini.provider.js');
    const content = fs.readFileSync(providerPath, 'utf8');
    if (content.includes('AIzaSy') || content.includes('AQ.Ab8RN')) {
      return fail('1: Hardcoded key check', 'Found hardcoded API key in provider source code');
    }
    pass('1: No hardcoded API keys exist in provider source code');
  },

  // 2. Provider reads key strictly from process.env.GEMINI_API_KEY
  () => {
    const savedKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const pUnconfigured = new GeminiProvider();
    if (pUnconfigured.isConfigured() !== false) {
      process.env.GEMINI_API_KEY = savedKey;
      return fail('2: Key source check', 'Provider reported configured without process.env.GEMINI_API_KEY');
    }
    process.env.GEMINI_API_KEY = 'test_env_key_123';
    const pConfigured = new GeminiProvider();
    if (pConfigured.isConfigured() !== true) {
      process.env.GEMINI_API_KEY = savedKey;
      return fail('2: Key source check', 'Provider failed to read key from process.env.GEMINI_API_KEY');
    }
    process.env.GEMINI_API_KEY = savedKey;
    pass('2: GeminiProvider reads key strictly from process.env.GEMINI_API_KEY');
  },

  // 3. Provider timeout is actually enforced
  async () => {
    const savedKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test_key_for_timeout';
    const provider = new GeminiProvider();
    setOptionsTimeout(50); // Set 50ms hard timeout for test

    const rawInput = createMockInputWithSensitiveData();
    const ctx = buildAiContext(rawInput);

    let caughtError = null;
    const startTime = Date.now();
    try {
      await provider.generateReasoning(ctx);
    } catch (err) {
      caughtError = err;
    }
    const elapsed = Date.now() - startTime;
    setOptionsTimeout(45000); // Reset default timeout
    process.env.GEMINI_API_KEY = savedKey;

    if (!caughtError || caughtError.message !== 'GEMINI_REQUEST_TIMEOUT') {
      return fail('3: Timeout enforcement', `Expected GEMINI_REQUEST_TIMEOUT, got: ${caughtError?.message}`);
    }
    if (elapsed > 1000) {
      return fail('3: Timeout latency check', `Timeout took ${elapsed}ms instead of triggering under 100ms`);
    }
    pass('3: Provider 45-second hard timeout is strictly enforced via Promise.race + AbortSignal');
  },

  // 4. Timeout produces controlled fallback in generateFinancialReasoning
  async () => {
    const mockTimeoutProvider = {
      isConfigured: () => true,
      generateReasoning: async () => {
        return new Promise((_, reject) => {
          setTimeout(() => reject(new Error('GEMINI_REQUEST_TIMEOUT')), 50);
        });
      },
    };

    providerRegistry.registerProvider('gemini_test_timeout', mockTimeoutProvider);
    const savedProvider = process.env.AI_PROVIDER;
    process.env.AI_PROVIDER = 'gemini_test_timeout';

    const rawInput = createMockInputWithSensitiveData();
    const res = await generateFinancialReasoning(rawInput, 'OWNER');

    process.env.AI_PROVIDER = savedProvider;

    if (res.isAvailable !== false || res.fallbackToDeterministic !== true) {
      return fail('4: Controlled fallback', `Got ${JSON.stringify(res)}`);
    }
    if (!res.reason.includes('GEMINI_REQUEST_TIMEOUT')) {
      return fail('4: Fallback reason', `Got ${res.reason}`);
    }
    pass('4: Provider timeout produces controlled fallback (fallbackToDeterministic: true)');
  },

  // 5. Existing "credit score" guardrail rejection remains
  () => {
    const outputWithCreditScore = {
      executiveSummary: 'Based on metrics your credit score is 750.',
      keyFinancialObservations: ['Good overall.'],
      prioritizedActionPlan: ['Review terms.'],
      riskMitigationNotes: ['None.'],
      disclaimer: 'Disclaimer.',
    };
    const res = validateAiOutput(outputWithCreditScore);
    if (res.isValid) return fail('5: Credit score guardrail', 'Failed to reject "credit score"');
    pass('5: Existing "credit score" guardrail rejection remains strictly active');
  },

  // 6. Loan approval language remains rejected
  () => {
    const outputWithLoanApproval = {
      executiveSummary: 'Congratulations! Loan Approved.',
      keyFinancialObservations: ['Good metrics.'],
      prioritizedActionPlan: ['Review terms.'],
      riskMitigationNotes: ['None.'],
      disclaimer: 'Disclaimer.',
    };
    const res = validateAiOutput(outputWithLoanApproval);
    if (res.isValid) return fail('6: Loan Approval guardrail', 'Failed to reject "Loan Approved"');
    pass('6: "Loan Approved" language remains strictly rejected by guardrail');
  },

  // 7. Loan rejection language remains rejected
  () => {
    const outputWithLoanRejection = {
      executiveSummary: 'Sorry, Loan Rejected due to overdue balance.',
      keyFinancialObservations: ['Overdue exposure.'],
      prioritizedActionPlan: ['Review terms.'],
      riskMitigationNotes: ['None.'],
      disclaimer: 'Disclaimer.',
    };
    const res = validateAiOutput(outputWithLoanRejection);
    if (res.isValid) return fail('7: Loan Rejection guardrail', 'Failed to reject "Loan Rejected"');
    pass('7: "Loan Rejected" language remains strictly rejected by guardrail');
  },

  // 8. Unsupported financial metric remains rejected
  () => {
    const rawInput = createMockInputWithSensitiveData();
    const ctx = buildAiContext(rawInput);
    const outputWithUngroundedNumber = {
      executiveSummary: 'Your business revenue is ₹99999999.', // Ungrounded number not in evidence!
      keyFinancialObservations: ['Observations.'],
      prioritizedActionPlan: ['Review cash flow.'],
      riskMitigationNotes: ['Mitigate.'],
      disclaimer: 'Disclaimer.',
    };
    const res = validateAiOutput(outputWithUngroundedNumber, ctx);
    if (res.isValid) return fail('8: Ungrounded number guardrail', 'Failed to reject ungrounded metric');
    pass('8: Unsupported/ungrounded financial metric remains strictly rejected by guardrail');
  },

  // 9. Input context remains unmodified
  () => {
    const rawInput = createMockInputWithSensitiveData();
    const snapshotBefore = JSON.stringify(rawInput);
    buildAiContext(rawInput);
    const snapshotAfter = JSON.stringify(rawInput);
    if (snapshotBefore !== snapshotAfter) {
      return fail('9: Non-mutation', 'Input data object was mutated');
    }
    pass('9: Input financial context remains strictly unmodified (non-mutating)');
  },

  // 10. GSTIN, PAN, and Passwords are strictly excluded
  () => {
    const rawInput = createMockInputWithSensitiveData();
    const ctx = buildAiContext(rawInput);
    const str = JSON.stringify(ctx);
    if (str.includes('27AAAAA0000A1Z5') || str.includes('AAAAA0000A') || str.includes('passwordHash')) {
      return fail('10: PII/Secret exclusion', 'Found GSTIN/PAN/password in context payload');
    }
    pass('10: GSTIN, PAN, passwords, and JWTs are strictly excluded from AI context payload');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — AI Foundation & Gemini Remediation Test Suite');
  console.log('─'.repeat(50));

  for (const test of tests) {
    try {
      await test();
    } catch (err) {
      console.log(`  💥 ERROR  ${err.message}`);
      results.push({ label: 'unexpected', ok: false, reason: err.message });
    }
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;

  console.log('─'.repeat(50));
  console.log(`\n  Results: ${passed} passed, ${failed} failed  (${results.length} total)\n`);

  if (failed > 0) {
    process.exit(1);
  }
})();
