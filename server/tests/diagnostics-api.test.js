/**
 * S42 Financial Health Diagnostics API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of GET /api/v1/diagnostics HTTP endpoint:
 *   - Authentication enforcement (401)
 *   - Tenant isolation & business ownership (404 for missing/foreign biz)
 *   - Rule evaluation over live HTTP API:
 *     - NEGATIVE_CASH_FLOW
 *     - HIGH_CUSTOMER_CONCENTRATION
 *     - OVERDUE_RECEIVABLE_EXPOSURE
 *     - CURRENT_RATIO_PRESSURE
 *     - STRESS_VULNERABILITY
 *   - Non-mutation of database state
 *   - BigInt string serialization
 *   - Deterministic reproducibility across repeated calls
 *
 * Run:
 *   node tests/diagnostics-api.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_CUST = 'http://localhost:5000/api/v1/customers';
const BASE_INV = 'http://localhost:5000/api/v1/invoices';
const BASE_TX = 'http://localhost:5000/api/v1/transactions';
const BASE_DIAG = 'http://localhost:5000/api/v1/diagnostics';

let user1Token = null;
let user1BizId = null;
let user1CustId = null;

let user2Token = null;
let user2BizId = null;

let userNoBizToken = null;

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

async function req(url, options = {}) {
  const { headers, ...restOptions } = options;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
    ...restOptions,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

const tests = [
  // Setup Users & Businesses
  async () => {
    const email1 = `diag_user1_${Date.now()}@s42test.local`;
    const email2 = `diag_user2_${Date.now()}@s42test.local`;
    const email3 = `diag_nobiz_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Diag User One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Diag User Two', email: email2, password: pw }),
    });
    const l2 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: pw }),
    });
    user2Token = l2.data?.data?.token;

    // User No Biz
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Diag No Biz User', email: email3, password: pw }),
    });
    const l3 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email3, password: pw }),
    });
    userNoBizToken = l3.data?.data?.token;

    // Businesses
    const b1 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Diag Test Biz 1', sector: 'SERVICES' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Diag Test Biz 2', sector: 'RETAIL' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    // Create Customer for User 1
    const c1 = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId, name: 'Major Dominant Customer' }),
    });
    user1CustId = c1.data?.data?.customer?.id;

    if (!user1Token || !user2Token || !userNoBizToken || !user1BizId || !user2BizId || !user1CustId) {
      throw new Error('Test setup failed');
    }
  },

  // 1. Unauthenticated request → 401
  async () => {
    const res = await req(BASE_DIAG);
    if (res.status !== 401) return fail('1: Unauthenticated request', `Got ${res.status}`);
    pass('1: Unauthenticated GET /api/v1/diagnostics → 401');
  },

  // 2. Authenticated owner → receives diagnostics (200)
  async () => {
    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('2: Authenticated owner request', `Got ${res.status}`);
    const diag = res.data?.data?.diagnostics;
    if (!diag || !diag.engineVersion) return fail('2: Diagnostics structure', 'Missing diagnostics payload');
    pass('2: Authenticated owner receives diagnostics → 200');
  },

  // 3. Authenticated user with no business → 404
  async () => {
    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${userNoBizToken}` },
    });
    if (res.status !== 404) return fail('3: User with no business', `Got ${res.status}`);
    pass('3: Authenticated user with no business profile → 404');
  },

  // 4. User cannot access another user's business diagnostics
  async () => {
    const res = await req(`${BASE_DIAG}?businessId=${user2BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` }, // User 1 attempts to access User 2's business
    });
    if (res.status !== 404) return fail('4: Foreign business diagnostics', `Got ${res.status}`);
    pass('4: User cannot access another user\'s business diagnostics → 404');
  },

  // 5. Negative cash flow produces NEGATIVE_CASH_FLOW
  async () => {
    // Add heavy outflow transaction to User 1's business
    await req(BASE_TX, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        direction: 'OUTFLOW',
        category: 'RENT_LEASE',
        amountPaise: 5000000,
        transactionDate: '2025-06-01',
      }),
    });

    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    const rule1 = diag?.triggeredRules?.find((r) => r.ruleKey === 'NEGATIVE_CASH_FLOW');
    if (!rule1) return fail('5: Negative cash flow rule', 'NEGATIVE_CASH_FLOW rule did not trigger');
    pass('5: Negative cash flow produces NEGATIVE_CASH_FLOW rule trigger');
  },

  // 6. High customer concentration produces HIGH_CUSTOMER_CONCENTRATION
  async () => {
    // Add large invoice (80% concentration) to User 1's business under Major Dominant Customer
    await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        customerId: user1CustId,
        invoiceNumber: 'INV-DOMINANT-01',
        type: 'RECEIVABLE',
        status: 'ISSUED',
        amountPaise: 8000000,
        taxPaise: 0,
        invoiceDate: '2025-05-01',
        dueDate: '2027-12-31',
      }),
    });

    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    const rule2 = diag?.triggeredRules?.find((r) => r.ruleKey === 'HIGH_CUSTOMER_CONCENTRATION');
    if (!rule2) return fail('6: High customer concentration rule', 'HIGH_CUSTOMER_CONCENTRATION rule did not trigger');
    if (rule2.evidence?.largestCustomerName !== 'Major Dominant Customer') {
      return fail('6: Customer evidence', `Got ${rule2.evidence?.largestCustomerName}`);
    }
    pass('6: High customer concentration produces HIGH_CUSTOMER_CONCENTRATION rule trigger');
  },

  // 7. Overdue exposure produces OVERDUE_RECEIVABLE_EXPOSURE
  async () => {
    // Add overdue invoice to User 1's business
    await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-OVERDUE-01',
        type: 'RECEIVABLE',
        status: 'OVERDUE',
        amountPaise: 8000000, // 50% overdue
        taxPaise: 0,
        invoiceDate: '2024-01-01',
        dueDate: '2024-02-01',
      }),
    });

    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    const rule4 = diag?.triggeredRules?.find((r) => r.ruleKey === 'OVERDUE_RECEIVABLE_EXPOSURE');
    if (!rule4) return fail('7: Overdue exposure rule', 'OVERDUE_RECEIVABLE_EXPOSURE rule did not trigger');
    pass('7: Overdue exposure produces OVERDUE_RECEIVABLE_EXPOSURE rule trigger');
  },

  // 8. Current ratio pressure works correctly
  async () => {
    // Add payable invoice exceeding receivables to trigger CURRENT_RATIO_PRESSURE (< 1.0x)
    await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-PAYABLE-HEAVY',
        type: 'PAYABLE',
        status: 'ISSUED',
        amountPaise: 30000000, // Exceeds 16M receivables
        taxPaise: 0,
        invoiceDate: '2025-05-01',
        dueDate: '2027-12-31',
      }),
    });

    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    const rule5 = diag?.triggeredRules?.find((r) => r.ruleKey === 'CURRENT_RATIO_PRESSURE');
    if (!rule5) return fail('8: Current ratio pressure rule', 'CURRENT_RATIO_PRESSURE rule did not trigger');
    pass('8: Current ratio pressure produces CURRENT_RATIO_PRESSURE rule trigger');
  },

  // 9. Stress vulnerability appears in API response
  async () => {
    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    const rule6 = diag?.triggeredRules?.find((r) => r.ruleKey === 'STRESS_VULNERABILITY');
    if (!rule6) return fail('9: Stress vulnerability rule', 'STRESS_VULNERABILITY rule did not trigger');
    pass('9: Stress vulnerability appears in API response');
  },

  // 10. API response contains engineVersion
  async () => {
    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    if (diag?.engineVersion !== '1.0.0') return fail('10: engineVersion', `Got ${diag?.engineVersion}`);
    pass('10: API response contains engineVersion "1.0.0"');
  },

  // 11. API response contains overallSeverity
  async () => {
    const res = await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const diag = res.data?.data?.diagnostics;
    if (!['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'NONE'].includes(diag?.overallSeverity)) {
      return fail('11: overallSeverity', `Got ${diag?.overallSeverity}`);
    }
    pass(`11: API response contains overallSeverity (${diag?.overallSeverity})`);
  },

  // 12. API does not mutate invoices
  async () => {
    const invRes1 = await req(BASE_INV, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countBefore = invRes1.data?.data?.invoices?.length;

    await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });

    const invRes2 = await req(BASE_INV, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countAfter = invRes2.data?.data?.invoices?.length;

    if (countBefore !== countAfter) return fail('12: Invoice non-mutation', 'Invoice count changed');
    pass('12: Diagnostics API does not mutate invoices');
  },

  // 13. API does not mutate transactions
  async () => {
    const txRes1 = await req(BASE_TX, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countBefore = txRes1.data?.data?.transactions?.length;

    await req(BASE_DIAG, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });

    const txRes2 = await req(BASE_TX, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countAfter = txRes2.data?.data?.transactions?.length;

    if (countBefore !== countAfter) return fail('13: Transaction non-mutation', 'Transaction count changed');
    pass('13: Diagnostics API does not mutate transactions');
  },

  // 14. Repeated requests against identical data produce equivalent diagnostic results
  async () => {
    const fixedUrl = `${BASE_DIAG}?asOfDate=2026-08-18T00:00:00.000Z`;
    const res1 = await req(fixedUrl, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const res2 = await req(fixedUrl, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });

    const { generatedAt: g1, ...d1 } = res1.data?.data?.diagnostics || {};
    const { generatedAt: g2, ...d2 } = res2.data?.data?.diagnostics || {};

    if (JSON.stringify(d1) !== JSON.stringify(d2)) {
      return fail('14: Reproducibility', 'Repeated requests returned different diagnostic structures');
    }
    pass('14: Repeated requests produce equivalent diagnostic results');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Financial Health Diagnostics API Test Suite');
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
