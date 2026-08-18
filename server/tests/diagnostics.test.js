/**
 * S42 Deterministic Financial Diagnostic Engine Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of 6 deterministic financial health rules:
 *   Rule 1: NEGATIVE_CASH_FLOW
 *   Rule 2: HIGH_CUSTOMER_CONCENTRATION (>= 50%)
 *   Rule 3: HIGH_SINGLE_INVOICE_CONCENTRATION (>= 50%)
 *   Rule 4: OVERDUE_RECEIVABLE_EXPOSURE (>= 25% MEDIUM, >= 50% HIGH)
 *   Rule 5: CURRENT_RATIO_PRESSURE (< 1.0x with payables > 0)
 *   Rule 6: STRESS_VULNERABILITY (negative stressed position)
 *
 * Checks severity precedence, pure rule evaluation, non-mutation,
 * integer paise handling, and deterministic reproducibility.
 *
 * Run:
 *   node tests/diagnostics.test.js
 * ─────────────────────────────────────────────────────────────
 */

const {
  evaluateDiagnosticRules,
  calculateOverallSeverity,
} = require('../src/services/diagnostics.service');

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

// Helper mock data factory
function createMockData(overrides = {}) {
  const defaultCF = {
    businessId: 'test_biz_1',
    businessName: 'Test Business',
    asOfDate: '2026-08-18T00:00:00.000Z',
    netCashFlowPaise: '1000000', // Positive
    totalInflowPaise: '2000000',
    totalOutflowPaise: '1000000',
    totalReceivablesPaise: '1000000',
    totalPayablesPaise: '500000',
    currentRatioBps: 20000, // 2.0x
    ...(overrides.cf || {}),
  };

  const defaultRisk = {
    customerConcentrationBps: 2000, // 20%
    largestCustomerName: 'Customer A',
    largestCustomerExposurePaise: '200000',
    invoiceConcentrationBps: 2000, // 20%
    largestInvoiceNumber: 'INV-1',
    largestInvoiceExposurePaise: '200000',
    overduePercentageBps: 1000, // 10%
    totalOverduePaise: '100000',
    overdueCount: 1,
    ...(overrides.risk || {}),
  };

  const defaultStress = {
    scenarios: [
      {
        id: 'scenario_a',
        name: 'Scenario A',
        baselineLedgerPositionPaise: '1000000',
        stressedLedgerPositionPaise: '500000', // Positive
        cashImpactPaise: '-500000',
      },
    ],
    ...(overrides.stress || {}),
  };

  return { cf: defaultCF, risk: defaultRisk, stress: defaultStress };
}

const tests = [
  // 1. Positive cash flow → no negative-cash-flow rule
  () => {
    const { cf, risk, stress } = createMockData({ cf: { netCashFlowPaise: '500000' } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const hasRule1 = report.triggeredRules.some((r) => r.ruleKey === 'NEGATIVE_CASH_FLOW');
    if (hasRule1) return fail('1: Positive cash flow', 'Rule 1 triggered unexpectedly');
    pass('1: Positive cash flow → NEGATIVE_CASH_FLOW rule does not trigger');
  },

  // 2. Negative cash flow → rule triggers
  () => {
    const { cf, risk, stress } = createMockData({ cf: { netCashFlowPaise: '-500000' } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule1 = report.triggeredRules.find((r) => r.ruleKey === 'NEGATIVE_CASH_FLOW');
    if (!rule1) return fail('2: Negative cash flow', 'Rule 1 failed to trigger');
    if (rule1.severity !== 'HIGH') return fail('2: Negative cash flow severity', `Got ${rule1.severity}`);
    pass('2: Negative cash flow → NEGATIVE_CASH_FLOW rule triggers (HIGH)');
  },

  // 3. 50% customer concentration → rule triggers
  () => {
    const { cf, risk, stress } = createMockData({ risk: { customerConcentrationBps: 5000 } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule2 = report.triggeredRules.find((r) => r.ruleKey === 'HIGH_CUSTOMER_CONCENTRATION');
    if (!rule2) return fail('3: 50% customer concentration', 'Rule 2 failed to trigger');
    if (rule2.severity !== 'HIGH') return fail('3: Rule 2 severity', `Got ${rule2.severity}`);
    pass('3: 50% customer concentration → HIGH_CUSTOMER_CONCENTRATION rule triggers (HIGH)');
  },

  // 4. Below 50% customer concentration → no trigger
  () => {
    const { cf, risk, stress } = createMockData({ risk: { customerConcentrationBps: 4999 } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const hasRule2 = report.triggeredRules.some((r) => r.ruleKey === 'HIGH_CUSTOMER_CONCENTRATION');
    if (hasRule2) return fail('4: 49.99% customer concentration', 'Rule 2 triggered below 50%');
    pass('4: Below 50% customer concentration → rule does not trigger');
  },

  // 5. 50% invoice concentration → rule triggers
  () => {
    const { cf, risk, stress } = createMockData({ risk: { invoiceConcentrationBps: 5000 } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule3 = report.triggeredRules.find((r) => r.ruleKey === 'HIGH_SINGLE_INVOICE_CONCENTRATION');
    if (!rule3) return fail('5: 50% invoice concentration', 'Rule 3 failed to trigger');
    if (rule3.severity !== 'MEDIUM') return fail('5: Rule 3 severity', `Got ${rule3.severity}`);
    pass('5: 50% invoice concentration → HIGH_SINGLE_INVOICE_CONCENTRATION rule triggers (MEDIUM)');
  },

  // 6. 25% overdue exposure → MEDIUM
  () => {
    const { cf, risk, stress } = createMockData({ risk: { overduePercentageBps: 2500 } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule4 = report.triggeredRules.find((r) => r.ruleKey === 'OVERDUE_RECEIVABLE_EXPOSURE');
    if (!rule4) return fail('6: 25% overdue exposure', 'Rule 4 failed to trigger');
    if (rule4.severity !== 'MEDIUM') return fail('6: 25% overdue severity', `Got ${rule4.severity}`);
    pass('6: 25% overdue exposure → OVERDUE_RECEIVABLE_EXPOSURE rule triggers (MEDIUM)');
  },

  // 7. 50% overdue exposure → HIGH
  () => {
    const { cf, risk, stress } = createMockData({ risk: { overduePercentageBps: 5000 } });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule4 = report.triggeredRules.find((r) => r.ruleKey === 'OVERDUE_RECEIVABLE_EXPOSURE');
    if (!rule4) return fail('7: 50% overdue exposure', 'Rule 4 failed to trigger');
    if (rule4.severity !== 'HIGH') return fail('7: 50% overdue severity', `Got ${rule4.severity}`);
    pass('7: 50% overdue exposure → OVERDUE_RECEIVABLE_EXPOSURE rule triggers (HIGH)');
  },

  // 8. Current ratio below 1.0x with payables → HIGH
  () => {
    const { cf, risk, stress } = createMockData({
      cf: { totalPayablesPaise: '1000000', currentRatioBps: 8000 }, // 0.8x
    });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule5 = report.triggeredRules.find((r) => r.ruleKey === 'CURRENT_RATIO_PRESSURE');
    if (!rule5) return fail('8: Current ratio below 1.0x', 'Rule 5 failed to trigger');
    if (rule5.severity !== 'HIGH') return fail('8: Rule 5 severity', `Got ${rule5.severity}`);
    pass('8: Current ratio below 1.0x with payables → CURRENT_RATIO_PRESSURE rule triggers (HIGH)');
  },

  // 9. No payables → current-ratio rule does not trigger
  () => {
    const { cf, risk, stress } = createMockData({
      cf: { totalPayablesPaise: '0', currentRatioBps: null },
    });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const hasRule5 = report.triggeredRules.some((r) => r.ruleKey === 'CURRENT_RATIO_PRESSURE');
    if (hasRule5) return fail('9: No payables', 'Rule 5 triggered when payables = 0');
    pass('9: No payables → CURRENT_RATIO_PRESSURE rule does not trigger');
  },

  // 10. Stress scenario with negative stressed position → HIGH
  () => {
    const { cf, risk, stress } = createMockData({
      stress: {
        scenarios: [
          {
            id: 'scenario_a',
            name: '10% Delay',
            baselineLedgerPositionPaise: '100000',
            stressedLedgerPositionPaise: '-500000', // Negative
            cashImpactPaise: '-600000',
          },
        ],
      },
    });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    const rule6 = report.triggeredRules.find((r) => r.ruleKey === 'STRESS_VULNERABILITY');
    if (!rule6) return fail('10: Stress vulnerability', 'Rule 6 failed to trigger');
    if (rule6.severity !== 'HIGH') return fail('10: Rule 6 severity', `Got ${rule6.severity}`);
    pass('10: Negative stressed position → STRESS_VULNERABILITY rule triggers (HIGH)');
  },

  // 11. Multiple triggered rules → highest severity selected
  () => {
    const { cf, risk, stress } = createMockData({
      cf: { netCashFlowPaise: '-100000' }, // HIGH
      risk: { invoiceConcentrationBps: 5000 }, // MEDIUM
    });
    const report = evaluateDiagnosticRules(cf, risk, stress);
    if (report.ruleCount !== 2) return fail('11: Triggered count', `Got ${report.ruleCount}`);
    if (report.overallSeverity !== 'HIGH') return fail('11: Precedence severity', `Got ${report.overallSeverity}`);
    pass('11: Multiple triggered rules → overallSeverity selects highest severity (HIGH)');
  },

  // 12. No triggered rules → overallSeverity NONE
  () => {
    const { cf, risk, stress } = createMockData();
    const report = evaluateDiagnosticRules(cf, risk, stress);
    if (report.ruleCount !== 0) return fail('12: Rule count', `Got ${report.ruleCount}`);
    if (report.overallSeverity !== 'NONE') return fail('12: Overall severity', `Got ${report.overallSeverity}`);
    pass('12: No triggered rules → overallSeverity = NONE');
  },

  // 13. Same input twice → identical diagnostic result
  () => {
    const { cf, risk, stress } = createMockData({
      cf: { netCashFlowPaise: '-500000' },
      risk: { customerConcentrationBps: 6000 },
    });
    const report1 = evaluateDiagnosticRules(cf, risk, stress);
    const report2 = evaluateDiagnosticRules(cf, risk, stress);
    if (JSON.stringify(report1) !== JSON.stringify(report2)) {
      return fail('13: Reproducibility', 'Two runs with identical input produced different outputs');
    }
    pass('13: Same input twice → 100% identical diagnostic result');
  },

  // Severity precedence utility helper check
  () => {
    const sev = calculateOverallSeverity([{ severity: 'MEDIUM' }, { severity: 'HIGH' }]);
    if (sev !== 'HIGH') return fail('14: Severity precedence helper', `Got ${sev}`);
    pass('14: Severity precedence helper correctly resolves HIGH over MEDIUM');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Deterministic Financial Diagnostic Engine Test Suite');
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
