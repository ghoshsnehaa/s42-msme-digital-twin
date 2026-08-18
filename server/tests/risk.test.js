/**
 * S42 Invoice Risk & Stress Scenario Engine Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of deterministic risk scoring, customer concentration,
 * overdue invoice detection, 6 what-if stress scenario simulations,
 * database non-mutation, BigInt serialization, and tenant isolation.
 *
 * Run:
 *   node tests/risk.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_CUST = 'http://localhost:5000/api/v1/customers';
const BASE_INV = 'http://localhost:5000/api/v1/invoices';
const BASE_RISK = 'http://localhost:5000/api/v1/risk';

let user1Token = null;
let user1BizId = null;
let cust1Id = null;
let cust2Id = null;

let user2Token = null;
let user2BizId = null;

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
  // Setup: Users, Customers & Invoices
  async () => {
    const email1 = `risk_owner1_${Date.now()}@s42test.local`;
    const email2 = `risk_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Risk Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Risk Owner Two', email: email2, password: pw }),
    });
    const l2 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: pw }),
    });
    user2Token = l2.data?.data?.token;

    // Businesses
    const b1 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Risk Engine Biz 1', sector: 'SERVICES' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Risk Engine Biz 2', sector: 'RETAIL' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    // Customers for User 1
    const c1 = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId, name: 'Acme Corp Mega', industry: 'TECH' }),
    });
    cust1Id = c1.data?.data?.customer?.id;

    const c2 = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId, name: 'Beta Logistics Mini', industry: 'LOGISTICS' }),
    });
    cust2Id = c2.data?.data?.customer?.id;

    // Invoices for User 1:
    // INV-R1: Acme Corp Mega, ₹80,000 (8000000 paise), ISSUED (Active) -> 80% concentration!
    await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        customerId: cust1Id,
        invoiceNumber: 'INV-R1',
        type: 'RECEIVABLE',
        status: 'ISSUED',
        amountPaise: 8000000,
        taxPaise: 0,
        invoiceDate: '2025-05-01',
        dueDate: '2027-12-31',
      }),
    });

    // INV-R2: Beta Logistics Mini, ₹20,000 (2000000 paise), OVERDUE (DueDate 2024-01-01) -> Overdue!
    await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        customerId: cust2Id,
        invoiceNumber: 'INV-R2',
        type: 'RECEIVABLE',
        status: 'OVERDUE',
        amountPaise: 2000000,
        taxPaise: 0,
        invoiceDate: '2024-01-01',
        dueDate: '2024-02-01',
      }),
    });

    if (!user1Token || !user2Token || !cust1Id || !cust2Id) {
      throw new Error('Test setup failed: missing prerequisite data');
    }
  },

  // A ── Unauthenticated GET /risk/summary → 401
  async () => {
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`);
    if (res.status !== 401) return fail('A: Unauthenticated summary → 401', `Got ${res.status}`);
    pass('A: Unauthenticated GET /risk/summary → 401');
  },

  // B ── Unauthenticated GET /risk/stress-scenarios → 401
  async () => {
    const res = await req(`${BASE_RISK}/stress-scenarios?businessId=${user1BizId}`);
    if (res.status !== 401) return fail('B: Unauthenticated stress → 401', `Got ${res.status}`);
    pass('B: Unauthenticated GET /risk/stress-scenarios → 401');
  },

  // C ── Authenticated user can fetch risk summary
  async () => {
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('C: Authenticated risk summary', `Got ${res.status}`);
    pass('C: Authenticated user can fetch risk summary → 200');
  },

  // D ── Another user's business cannot be accessed → 404
  async () => {
    const res = await req(`${BASE_RISK}/summary?businessId=${user2BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 404) return fail('D: Cross-tenant risk summary', `Got ${res.status}`);
    pass('D: Another user\'s business cannot be accessed → 404');
  },

  // E ── User with no invoices → Insufficient data handling
  async () => {
    const res = await req(`${BASE_RISK}/summary?businessId=${user2BizId}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    const r = res.data?.data?.risk;
    if (r?.totalReceivablesPaise !== '0') return fail('E: Zero receivables', `Got ${r?.totalReceivablesPaise}`);
    if (r?.customerSeverity !== 'LOW') return fail('E: Zero receivables customer severity', `Got ${r?.customerSeverity}`);
    pass('E: User with no active invoices handles zero-data cleanly');
  },

  // F ── Overdue invoice detection & overdue percentage
  async () => {
    // Total Receivables = ₹100,000 (10000000 paise). Overdue = ₹20,000 (2000000 paise) -> 20.0% (2000 BPS)
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const r = res.data?.data?.risk;
    if (r?.totalOverduePaise !== '2000000') return fail('F: Overdue paise', `Got ${r?.totalOverduePaise}, expected 2000000`);
    if (r?.overdueCount !== 1) return fail('F: Overdue count', `Got ${r?.overdueCount}, expected 1`);
    if (r?.overduePercentageBps !== 2000) return fail('F: Overdue BPS', `Got ${r?.overduePercentageBps}, expected 2000`);
    pass('F: Overdue invoice detection & overdue percentage (20.0%)');
  },

  // G ── Customer concentration & top customer identification
  async () => {
    // Acme Corp Mega = ₹80,000 out of ₹100,000 -> 80.0% (8000 BPS) -> CRITICAL
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const r = res.data?.data?.risk;
    if (r?.largestCustomerName !== 'Acme Corp Mega') return fail('G: Top customer name', `Got ${r?.largestCustomerName}`);
    if (r?.largestCustomerExposurePaise !== '8000000') return fail('G: Top customer exp', `Got ${r?.largestCustomerExposurePaise}`);
    if (r?.customerConcentrationBps !== 8000) return fail('G: Customer BPS', `Got ${r?.customerConcentrationBps}`);
    if (r?.customerSeverity !== 'CRITICAL') return fail('G: Customer severity', `Got ${r?.customerSeverity}`);
    pass('G: Customer concentration calculation & top customer identification (80%)');
  },

  // H ── Large-Invoice concentration & top invoice identification
  async () => {
    // INV-R1 = ₹80,000 out of ₹100,000 -> 80.0% (8000 BPS) -> CRITICAL
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const r = res.data?.data?.risk;
    if (r?.largestInvoiceNumber !== 'INV-R1') return fail('H: Top invoice number', `Got ${r?.largestInvoiceNumber}`);
    if (r?.invoiceConcentrationBps !== 8000) return fail('H: Invoice BPS', `Got ${r?.invoiceConcentrationBps}`);
    if (r?.invoiceSeverity !== 'CRITICAL') return fail('H: Invoice severity', `Got ${r?.invoiceSeverity}`);
    pass('H: Single-invoice concentration & top invoice identification (80%)');
  },

  // I ── 6 Stress Scenarios generated with simulation flag
  async () => {
    const res = await req(`${BASE_RISK}/stress-scenarios?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const scs = res.data?.data?.scenarios || [];
    if (scs.length !== 6) return fail('I: Stress count', `Got ${scs.length} scenarios, expected 6`);
    const allSim = scs.every((s) => s.isSimulation === true);
    if (!allSim) return fail('I: Simulation flag', 'Some scenarios missing isSimulation: true');
    pass('I: 6 Stress Scenarios generated with simulation flag');
  },

  // J ── 10% receivable delay stress calculation
  async () => {
    // Total Receivables = ₹100,000 (10000000 paise). 10% delay = ₹10,000 (1000000 paise)
    const res = await req(`${BASE_RISK}/stress-scenarios?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const scs = res.data?.data?.scenarios || [];
    const sc10 = scs.find((s) => s.id === 'scenario_a_10pct_delay');
    if (sc10?.cashImpactPaise !== '-1000000') return fail('J: 10% delay impact', `Got ${sc10?.cashImpactPaise}, expected -1000000`);
    pass('J: 10% receivable delay stress calculation (-₹10,000)');
  },

  // K ── Top customer delay stress calculation
  async () => {
    // Top Customer (Acme Corp Mega) = ₹80,000 (8000000 paise) delay
    const res = await req(`${BASE_RISK}/stress-scenarios?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const scs = res.data?.data?.scenarios || [];
    const scTop = scs.find((s) => s.id === 'scenario_d_top_customer_delay');
    if (scTop?.cashImpactPaise !== '-8000000') return fail('K: Top customer delay', `Got ${scTop?.cashImpactPaise}, expected -8000000`);
    pass('K: Top customer payment delay stress calculation (-₹80,000)');
  },

  // L ── Largest invoice default delay stress calculation
  async () => {
    // Largest Invoice (INV-R1) = ₹80,000 (8000000 paise) delay
    const res = await req(`${BASE_RISK}/stress-scenarios?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const scs = res.data?.data?.scenarios || [];
    const scInv = scs.find((s) => s.id === 'scenario_e_largest_invoice_delay');
    if (scInv?.cashImpactPaise !== '-8000000') return fail('L: Largest invoice delay', `Got ${scInv?.cashImpactPaise}, expected -8000000`);
    pass('L: Largest invoice default delay stress calculation (-₹80,000)');
  },

  // M ── 20% outflow surge stress calculation
  async () => {
    // Outflow surge scenario exists and returns non-mutating simulated impact
    const res = await req(`${BASE_RISK}/stress-scenarios?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const scs = res.data?.data?.scenarios || [];
    const scSurge = scs.find((s) => s.id === 'scenario_f_20pct_outflow_surge');
    if (!scSurge?.id) return fail('M: Outflow surge scenario', 'Missing scenario_f_20pct_outflow_surge');
    pass('M: 20% outflow surge stress scenario calculated');
  },

  // N ── Stress simulations DO NOT mutate database state
  async () => {
    // Query risk summary again after running stress scenarios to confirm invoice count & amounts are identical
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const r = res.data?.data?.risk;
    if (r?.totalReceivablesPaise !== '10000000') return fail('N: Non-mutation', `Receivables changed to ${r?.totalReceivablesPaise}`);
    if (r?.activeInvoiceCount !== 2) return fail('N: Non-mutation', `Invoice count changed to ${r?.activeInvoiceCount}`);
    pass('N: Stress simulations DO NOT mutate database state');
  },

  // O ── BigInt monetary fields returned as JSON-safe strings
  async () => {
    const res = await req(`${BASE_RISK}/summary?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const r = res.data?.data?.risk;
    if (typeof r?.totalReceivablesPaise !== 'string') return fail('O: BigInt string', `Type is ${typeof r?.totalReceivablesPaise}`);
    if (typeof r?.totalOverduePaise !== 'string') return fail('O: BigInt string', `Type is ${typeof r?.totalOverduePaise}`);
    pass('O: BigInt monetary fields returned as JSON-safe strings');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Invoice Risk & Stress Engine Test Suite');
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
