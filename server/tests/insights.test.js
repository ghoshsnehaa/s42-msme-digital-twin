/**
 * S42 Grounded Financial Insights Layer Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of insights.service.js:
 *   - Conversion of diagnostic rules into structured insights
 *   - Category mapping & severity preservation
 *   - Preservation of raw evidence & engine provenance
 *   - Actionable human-review recommendation phrasing
 *   - Non-hallucination boundary checks (no credit/approval claims)
 *   - Pure determinism & non-mutation of input objects
 *
 * Run:
 *   node tests/insights.test.js
 * ─────────────────────────────────────────────────────────────
 */

const {
  generateStructuredInsights,
  buildInsightFromRule,
} = require('../src/services/insights.service');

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

// Helper mock diagnostic report generator
function createMockDiagnosticReport(triggeredRules = [], overallSeverity = 'NONE') {
  return {
    businessId: 'test_biz_insights_1',
    businessName: 'Insights Test MSME',
    asOfDate: '2026-08-18T00:00:00.000Z',
    engineVersion: '1.0.0',
    overallSeverity,
    ruleCount: triggeredRules.length,
    triggeredRules,
  };
}

const tests = [
  // 1. No triggered diagnostics → no insights
  () => {
    const report = createMockDiagnosticReport([], 'NONE');
    const result = generateStructuredInsights(report);
    if (result.insightCount !== 0 || result.insights.length !== 0) {
      return fail('1: No triggered diagnostics', `Got ${result.insightCount} insights`);
    }
    if (result.overallSeverity !== 'NONE') return fail('1: Overall severity', `Got ${result.overallSeverity}`);
    pass('1: No triggered diagnostics → produces 0 insights');
  },

  // 2. Negative cash flow → correct insight
  () => {
    const rule = {
      ruleKey: 'NEGATIVE_CASH_FLOW',
      severity: 'HIGH',
      title: 'Negative Recorded Cash Flow',
      triggered: true,
      evidence: { netCashFlowPaise: '-500000', totalInflowPaise: '1000000', totalOutflowPaise: '1500000' },
      explanation: 'Outflows exceed inflows.',
      recommendation: 'Examine major outflows.',
    };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    if (result.insightCount !== 1) return fail('2: Negative cash flow count', `Got ${result.insightCount}`);
    const ins = result.insights[0];
    if (ins.ruleKey !== 'NEGATIVE_CASH_FLOW' || ins.category !== 'LIQUIDITY') {
      return fail('2: RuleKey/Category', `Got ${ins.ruleKey} / ${ins.category}`);
    }
    if (ins.evidence?.netCashFlowPaise !== '-500000') return fail('2: Evidence', `Got ${ins.evidence?.netCashFlowPaise}`);
    pass('2: Negative cash flow → correct insight (category: LIQUIDITY, evidence preserved)');
  },

  // 3. High customer concentration → correct insight
  () => {
    const rule = {
      ruleKey: 'HIGH_CUSTOMER_CONCENTRATION',
      severity: 'HIGH',
      title: 'High Customer Concentration',
      triggered: true,
      evidence: { customerConcentrationBps: 8000, largestCustomerName: 'Acme Mega Corp' },
      explanation: 'High customer concentration.',
    };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.category !== 'CONCENTRATION') return fail('3: Category', `Got ${ins.category}`);
    if (!ins.recommendedActions.some((a) => a.includes('Acme Mega Corp'))) {
      return fail('3: Customer name in recommendation', 'Missing customer name');
    }
    pass('3: High customer concentration → correct insight with customer evidence');
  },

  // 4. High invoice concentration → correct insight
  () => {
    const rule = {
      ruleKey: 'HIGH_SINGLE_INVOICE_CONCENTRATION',
      severity: 'MEDIUM',
      title: 'High Single-Invoice Concentration',
      triggered: true,
      evidence: { invoiceConcentrationBps: 6000, largestInvoiceNumber: 'INV-999' },
      explanation: 'High invoice concentration.',
    };
    const report = createMockDiagnosticReport([rule], 'MEDIUM');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.category !== 'CONCENTRATION' || ins.severity !== 'MEDIUM') {
      return fail('4: Severity/Category', `Got ${ins.severity} / ${ins.category}`);
    }
    pass('4: High invoice concentration → correct insight (category: CONCENTRATION)');
  },

  // 5. 25% overdue exposure → correct insight (MEDIUM)
  () => {
    const rule = {
      ruleKey: 'OVERDUE_RECEIVABLE_EXPOSURE',
      severity: 'MEDIUM',
      title: 'Overdue Receivable Exposure',
      triggered: true,
      evidence: { overduePercentageBps: 2500, overdueCount: 2 },
      explanation: '25.0% overdue.',
    };
    const report = createMockDiagnosticReport([rule], 'MEDIUM');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.category !== 'RECEIVABLES' || ins.severity !== 'MEDIUM') {
      return fail('5: Category/Severity', `Got ${ins.category} / ${ins.severity}`);
    }
    pass('5: 25% overdue exposure → correct insight (MEDIUM)');
  },

  // 6. 50% overdue exposure → HIGH severity insight
  () => {
    const rule = {
      ruleKey: 'OVERDUE_RECEIVABLE_EXPOSURE',
      severity: 'HIGH',
      title: 'Overdue Receivable Exposure',
      triggered: true,
      evidence: { overduePercentageBps: 5000, overdueCount: 5 },
      explanation: '50.0% overdue.',
    };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.severity !== 'HIGH') return fail('6: HIGH severity overdue', `Got ${ins.severity}`);
    pass('6: 50% overdue exposure → HIGH severity insight');
  },

  // 7. Current ratio pressure → correct insight
  () => {
    const rule = {
      ruleKey: 'CURRENT_RATIO_PRESSURE',
      severity: 'HIGH',
      title: 'Current Ratio Working-Capital Pressure',
      triggered: true,
      evidence: { currentRatioBps: 8000 },
      explanation: 'Ratio below 1.0x.',
    };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.category !== 'WORKING_CAPITAL') return fail('7: Category', `Got ${ins.category}`);
    pass('7: Current ratio pressure → correct insight (category: WORKING_CAPITAL)');
  },

  // 8. Stress vulnerability → correct insight
  () => {
    const rule = {
      ruleKey: 'STRESS_VULNERABILITY',
      severity: 'HIGH',
      title: 'Stress Scenario Vulnerability',
      triggered: true,
      evidence: { vulnerableScenarioCount: 2 },
      explanation: '2 stress scenarios negative.',
    };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.category !== 'STRESS_RESILIENCE') return fail('8: Category', `Got ${ins.category}`);
    pass('8: Stress vulnerability → correct insight (category: STRESS_RESILIENCE)');
  },

  // 9. Multiple triggered rules → multiple insights
  () => {
    const r1 = { ruleKey: 'NEGATIVE_CASH_FLOW', severity: 'HIGH', triggered: true, evidence: {} };
    const r2 = { ruleKey: 'HIGH_CUSTOMER_CONCENTRATION', severity: 'HIGH', triggered: true, evidence: {} };
    const report = createMockDiagnosticReport([r1, r2], 'HIGH');
    const result = generateStructuredInsights(report);

    if (result.insightCount !== 2) return fail('9: Multiple insights count', `Got ${result.insightCount}`);
    pass('9: Multiple triggered rules → multiple structured insights generated');
  },

  // 10. Evidence is preserved in every insight object
  () => {
    const rule = {
      ruleKey: 'NEGATIVE_CASH_FLOW',
      severity: 'HIGH',
      triggered: true,
      evidence: { netCashFlowPaise: '-100000', customKey: 'test_val' },
    };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    const ins = result.insights[0];
    if (ins.evidence?.customKey !== 'test_val') return fail('10: Evidence preservation', `Got ${ins.evidence?.customKey}`);
    pass('10: Evidence is strictly preserved in generated insight objects');
  },

  // 11. Engine/version provenance is preserved
  () => {
    const rule = { ruleKey: 'NEGATIVE_CASH_FLOW', severity: 'HIGH', triggered: true, evidence: {} };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    report.engineVersion = '1.0.0';
    const result = generateStructuredInsights(report);

    if (result.source?.engine !== 'S42 Financial Diagnostics Engine') {
      return fail('11: Source engine', `Got ${result.source?.engine}`);
    }
    if (result.source?.engineVersion !== '1.0.0') {
      return fail('11: Engine version', `Got ${result.source?.engineVersion}`);
    }
    pass('11: Engine/version provenance is strictly preserved in source metadata');
  },

  // 12. Recommendations are present as human-review action items
  () => {
    const rule = { ruleKey: 'NEGATIVE_CASH_FLOW', severity: 'HIGH', triggered: true, evidence: {} };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);

    const recs = result.insights[0].recommendedActions;
    if (!Array.isArray(recs) || recs.length === 0) return fail('12: Recommendations', 'Missing recommendedActions');
    const validVerbs = ['review', 'investigate', 'prioritize', 'monitor', 'consider', 'evaluate'];
    const hasValidActionVerb = recs.some((r) => validVerbs.some((v) => r.toLowerCase().startsWith(v)));
    if (!hasValidActionVerb) return fail('12: Action verb phrasing', `Got ${recs.join('; ')}`);
    pass('12: Recommendations are present as human-review action items');
  },

  // 13. Unsupported financial claims are not generated
  () => {
    const rule = { ruleKey: 'NEGATIVE_CASH_FLOW', severity: 'HIGH', triggered: true, evidence: {} };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const result = generateStructuredInsights(report);
    const jsonStr = JSON.stringify(result).toLowerCase();

    const forbiddenPhrases = [
      'approve this loan',
      'reject this borrower',
      'the business will default',
      'sales are declining',
      'profitability',
      'creditworthiness score',
    ];
    for (const phrase of forbiddenPhrases) {
      if (jsonStr.includes(phrase)) {
        return fail('13: Unsupported claim', `Found forbidden phrase: "${phrase}"`);
      }
    }
    pass('13: Unsupported financial claims & decisioning words are strictly excluded');
  },

  // 14. Identical input produces identical output
  () => {
    const rule = { ruleKey: 'NEGATIVE_CASH_FLOW', severity: 'HIGH', triggered: true, evidence: { net: '-500' } };
    const report = createMockDiagnosticReport([rule], 'HIGH');

    const res1 = generateStructuredInsights(report);
    const res2 = generateStructuredInsights(report);

    if (JSON.stringify(res1) !== JSON.stringify(res2)) {
      return fail('14: Determinism', 'Identical input produced different outputs');
    }
    pass('14: Identical diagnostic input produces 100% identical insight output');
  },

  // 15. Input objects are not mutated
  () => {
    const rule = { ruleKey: 'NEGATIVE_CASH_FLOW', severity: 'HIGH', triggered: true, evidence: { net: '-500' } };
    const report = createMockDiagnosticReport([rule], 'HIGH');
    const snapshotBefore = JSON.stringify(report);

    generateStructuredInsights(report);

    const snapshotAfter = JSON.stringify(report);
    if (snapshotBefore !== snapshotAfter) {
      return fail('15: Non-mutation', 'Input diagnostic report was mutated');
    }
    pass('15: Input diagnostic report objects are strictly not mutated');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Grounded Financial Insights Layer Test Suite');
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
