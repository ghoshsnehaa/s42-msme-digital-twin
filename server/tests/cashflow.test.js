/**
 * S42 Deterministic Cash Flow Engine Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of deterministic arithmetic, BigInt serialization,
 * snapshot auditability, tenant isolation, zero-payables ratio handling,
 * and exact reproduction of recorded database facts.
 *
 * Prerequisites:
 *   • Server running on localhost:5000
 *
 * Run:
 *   node tests/cashflow.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_INV = 'http://localhost:5000/api/v1/invoices';
const BASE_PAY = 'http://localhost:5000/api/v1/payments';
const BASE_TX = 'http://localhost:5000/api/v1/transactions';
const BASE_CF = 'http://localhost:5000/api/v1/cashflow';

let user1Token = null;
let user1BizId = null;
let user2Token = null;
let user2BizId = null;

let inv001Id = null; // RECEIVABLE total 14750 (amount 12500 + tax 2250)
let payableInvId = null; // PAYABLE total 10000 (amount 10000 + tax 0)
let cancelledInvId = null; // CANCELLED RECEIVABLE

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
  // Setup: Register & Login two users, create test scenario matching prompt specs
  async () => {
    const email1 = `cf_owner1_${Date.now()}@s42test.local`;
    const email2 = `cf_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'CF Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'CF Owner Two', email: email2, password: pw }),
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
      body: JSON.stringify({ name: 'CF Twin Test Biz 1', sector: 'SERVICES' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'CF Twin Test Biz 2', sector: 'RETAIL' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    // ─────────────────────────────────────────────────────────
    // Known Test Data Scenario:
    // Invoice INV-001 (RECEIVABLE): Total ₹14,750 (1475000 paise).
    //   Paid in 2 installments: ₹5,000 (500000 paise) + ₹9,750 (975000 paise).
    //   Result: Fully PAID, Outstanding = ₹0.
    //   Auto-transactions: INFLOW ₹5,000 + INFLOW ₹9,750 = Total INFLOW ₹14,750 (1475000 paise).
    //
    // Manual Outflow Transaction:
    //   ₹20,000 (2000000 paise), RENT_LEASE.
    //
    // Expected Totals:
    //   Inflow: 1475000 paise (₹14,750)
    //   Outflow: 2000000 paise (₹20,000)
    //   Net: -525000 paise (-₹5,250)
    // ─────────────────────────────────────────────────────────

    // Create INV-001
    const i1 = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-001',
        type: 'RECEIVABLE',
        amountPaise: 1250000, // ₹12,500
        taxPaise: 225000,    // ₹2,250 (Total ₹14,750)
        invoiceDate: '2025-05-01',
        dueDate: '2025-06-01',
      }),
    });
    inv001Id = i1.data?.data?.invoice?.id;

    // Pay INV-001 in 2 payments
    await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: inv001Id,
        amountPaise: 500000, // ₹5,000
        paymentDate: '2025-05-10',
        paymentMethod: 'UPI',
      }),
    });
    await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: inv001Id,
        amountPaise: 975000, // ₹9,750
        paymentDate: '2025-05-20',
        paymentMethod: 'BANK_TRANSFER',
      }),
    });

    // Record Manual Outflow Transaction (Rent ₹20,000)
    await req(BASE_TX, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        direction: 'OUTFLOW',
        category: 'RENT_LEASE',
        amountPaise: 2000000, // ₹20,000
        transactionDate: '2025-05-05',
        description: 'Office Rent May 2025',
      }),
    });

    // Create an active RECEIVABLE invoice (INV-002: ₹30,000 total, ₹10,000 paid -> ₹20,000 outstanding)
    const i2 = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-002',
        type: 'RECEIVABLE',
        amountPaise: 3000000, // ₹30,000
        taxPaise: 0,
        invoiceDate: '2025-05-15',
        dueDate: '2025-06-15',
      }),
    });
    const inv002Id = i2.data?.data?.invoice?.id;
    await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: inv002Id,
        amountPaise: 1000000, // ₹10,000
        paymentDate: '2025-05-18',
      }),
    });

    // Create an active PAYABLE invoice (INV-PAY-01: ₹10,000 total, 0 paid -> ₹10,000 outstanding)
    const iPay = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-PAY-01',
        type: 'PAYABLE',
        status: 'ISSUED',
        amountPaise: 1000000, // ₹10,000
        taxPaise: 0,
        invoiceDate: '2025-05-10',
        dueDate: '2025-06-10',
      }),
    });
    payableInvId = iPay.data?.data?.invoice?.id;

    // Create a CANCELLED RECEIVABLE invoice (INV-CANCEL: ₹50,000, should be excluded from outstanding)
    const iCancel = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-CANCEL',
        type: 'RECEIVABLE',
        status: 'CANCELLED',
        amountPaise: 5000000,
        taxPaise: 0,
        invoiceDate: '2025-05-01',
        dueDate: '2025-06-01',
      }),
    });
    cancelledInvId = iCancel.data?.data?.invoice?.id;

    if (!user1Token || !user2Token || !inv001Id || !payableInvId || !cancelledInvId) {
      throw new Error('Test setup failed: could not prepare database test facts');
    }
  },

  // A ── Unauthenticated cash-flow request → 401
  async () => {
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, { method: 'GET' });
    if (res.status !== 401) return fail('A: Unauthenticated request → 401', `Got ${res.status}`);
    pass('A: Unauthenticated cash-flow request → 401');
  },

  // B ── Authenticated user can calculate own business cash flow → 200
  async () => {
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('B: Authenticated calculate own cash flow → 200', `Got ${res.status}`);
    pass('B: Authenticated user can calculate own business cash flow');
  },

  // C ── Another user's business cannot be accessed → 404
  async () => {
    const res = await req(`${BASE_CF}?businessId=${user2BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` }, // User 1 requests User 2's business
    });
    if (res.status !== 404) return fail('C: Another user\'s business → 404', `Got ${res.status}`);
    pass('C: Another user\'s business cannot be accessed → 404');
  },

  // D ── Inflow calculation accuracy
  async () => {
    // Payments: INV-001 (500000 + 975000 = 1475000) + INV-002 (1000000) = 2475000 paise
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.totalInflowPaise !== '2475000') return fail('D: Inflow calculation', `Got ${s?.totalInflowPaise}, expected 2475000`);
    pass('D: Inflow calculation accuracy');
  },

  // E ── Outflow calculation accuracy
  async () => {
    // Manual Rent Outflow = 2000000 paise
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.totalOutflowPaise !== '2000000') return fail('E: Outflow calculation', `Got ${s?.totalOutflowPaise}, expected 2000000`);
    pass('E: Outflow calculation accuracy');
  },

  // F ── Net cash-flow calculation (Inflow - Outflow)
  async () => {
    // 2475000 - 2000000 = 475000 paise (+₹4,750)
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.netCashFlowPaise !== '475000') return fail('F: Net cash flow', `Got ${s?.netCashFlowPaise}, expected 475000`);
    pass('F: Net cash-flow calculation');
  },

  // G ── Receivable calculation (Active RECEIVABLE invoices)
  async () => {
    // INV-001 (PAID -> 0), INV-002 (3000000 - 1000000 = 2000000 paise), INV-CANCEL (CANCELLED -> 0)
    // Total Receivables = 2000000 paise (₹20,000)
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.totalReceivablesPaise !== '2000000') return fail('G: Receivable calculation', `Got ${s?.totalReceivablesPaise}, expected 2000000`);
    pass('G: Receivable calculation');
  },

  // H ── Payable calculation (Active PAYABLE invoices)
  async () => {
    // INV-PAY-01 = 1000000 paise (₹10,000)
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.totalPayablesPaise !== '1000000') return fail('H: Payable calculation', `Got ${s?.totalPayablesPaise}, expected 1000000`);
    pass('H: Payable calculation');
  },

  // I ── Working-capital calculation (Receivables - Payables)
  async () => {
    // 2000000 - 1000000 = 1000000 paise (₹10,000)
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.workingCapitalPaise !== '1000000') return fail('I: Working capital', `Got ${s?.workingCapitalPaise}, expected 1000000`);
    pass('I: Working-capital calculation');
  },

  // J ── Current-ratio calculation in BPS
  async () => {
    // 2000000 / 1000000 = 2.0 -> 20000 BPS
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.currentRatioBps !== 20000) return fail('J: Current ratio in BPS', `Got ${s?.currentRatioBps}, expected 20000`);
    pass('J: Current-ratio calculation in BPS');
  },

  // K ── Zero-payables current ratio → null
  async () => {
    // Calculate User 2's cash flow (has 0 payables)
    const res = await req(`${BASE_CF}?businessId=${user2BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.currentRatioBps !== null) return fail('K: Zero-payables ratio', `Got ${s?.currentRatioBps}, expected null`);
    pass('K: Zero-payables current ratio → null');
  },

  // L ── BigInt serialization as strings
  async () => {
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (typeof s?.netCashFlowPaise !== 'string') return fail('L: BigInt serialization', `netCashFlowPaise type: ${typeof s?.netCashFlowPaise}`);
    if (typeof s?.recordedClosingPositionPaise !== 'string') return fail('L: BigInt serialization', `recordedClosingPositionPaise type: ${typeof s?.recordedClosingPositionPaise}`);
    pass('L: BigInt monetary fields returned as JSON-safe strings');
  },

  // M ── Snapshot creation in cash_flow_snapshots
  async () => {
    const res = await req(`${BASE_CF}/snapshot`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId }),
    });
    if (res.status !== 201) return fail('M: Snapshot creation → 201', `Got ${res.status}`);
    const snap = res.data?.data?.snapshot;
    if (!snap?.id) return fail('M: Snapshot creation', 'No snapshot ID returned');
    pass('M: Snapshot creation in cash_flow_snapshots');
  },

  // N ── Snapshot contains engineVersion: "1.0.0"
  async () => {
    const res = await req(`${BASE_CF}/snapshot`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId }),
    });
    const snap = res.data?.data?.snapshot;
    if (snap?.engineVersion !== '1.0.0') return fail('N: Snapshot engineVersion', `Got ${snap?.engineVersion}`);
    pass('N: Snapshot contains engineVersion: "1.0.0"');
  },

  // O ── Snapshot rawInputJson contains audit metadata
  async () => {
    const res = await req(`${BASE_CF}/snapshot`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId }),
    });
    const snap = res.data?.data?.snapshot;
    const raw = snap?.rawInputJson;
    if (!raw || raw.disclaimer === undefined || raw.isBankConnected !== false) {
      return fail('O: Snapshot rawInputJson', `Invalid rawInputJson: ${JSON.stringify(raw)}`);
    }
    pass('O: Snapshot rawInputJson is sufficient for audit/recalculation');
  },

  // P ── Deterministic reproducibility (same input -> exact same output)
  async () => {
    const res1 = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const res2 = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s1 = res1.data?.data?.summary;
    const s2 = res2.data?.data?.summary;

    if (
      s1?.netCashFlowPaise !== s2?.netCashFlowPaise ||
      s1?.workingCapitalPaise !== s2?.workingCapitalPaise ||
      s1?.currentRatioBps !== s2?.currentRatioBps
    ) {
      return fail('P: Deterministic reproducibility', 'Mismatch between calculation runs');
    }
    pass('P: Same input data produces exactly the same output');
  },

  // Q ── Payment-generated transactions included exactly once
  async () => {
    // List all transactions for business 1
    const res = await req(`${BASE_TX}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const txs = res.data?.data?.transactions || [];
    const autoTxs = txs.filter((t) => t.source === 'payment_auto');
    if (autoTxs.length !== 3) return fail('Q: Auto-transactions', `Got ${autoTxs.length} auto-transactions, expected 3 (2 for INV-001, 1 for INV-002)`);
    pass('Q: Payment-generated transactions included exactly once');
  },

  // R ── No double-counting of payment transactions
  async () => {
    // Verify cash flow totalInflow equals exact sum of transaction amounts
    const resTxs = await req(`${BASE_TX}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const txs = resTxs.data?.data?.transactions || [];
    const manualSum = txs.filter(t => t.direction === 'INFLOW').reduce((sum, t) => sum + BigInt(t.amountPaise), 0n);

    const resCF = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const cfInflow = BigInt(resCF.data?.data?.summary?.totalInflowPaise || '0');

    if (manualSum !== cfInflow) return fail('R: No double-counting', `Tx Inflow sum (${manualSum}) !== Engine Inflow (${cfInflow})`);
    pass('R: No double-counting of payment transactions');
  },

  // S ── Cancelled / written-off invoice behavior
  async () => {
    // INV-CANCEL has 5000000 paise amount, but is CANCELLED.
    // Verified in Test G that totalReceivables is 2000000, NOT 7000000.
    const res = await req(`${BASE_CF}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const s = res.data?.data?.summary;
    if (s?.totalReceivablesPaise === '7000000') return fail('S: Cancelled invoice included', 'Cancelled invoice was wrongly included in receivables');
    pass('S: Cancelled / written-off invoice excluded from receivables');
  },

  // T ── Verification against prompt's test data scenario
  async () => {
    // User 2 test data matching prompt scenario exactly:
    // INV-001 (1475000 paise paid) & Rent Outflow (2000000 paise)
    // Create dedicated scenario for User 2
    const iSpec = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({
        businessId: user2BizId,
        invoiceNumber: 'INV-SPEC-001',
        type: 'RECEIVABLE',
        amountPaise: 1250000, // ₹12,500
        taxPaise: 225000,    // ₹2,250 -> Total ₹14,750
        invoiceDate: '2025-05-01',
        dueDate: '2025-06-01',
      }),
    });
    const specInvId = iSpec.data?.data?.invoice?.id;

    // Payments ₹5,000 + ₹9,750 = ₹14,750
    await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ invoiceId: specInvId, amountPaise: 500000, paymentDate: '2025-05-10' }),
    });
    await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ invoiceId: specInvId, amountPaise: 975000, paymentDate: '2025-05-20' }),
    });

    // Manual Outflow Rent ₹20,000
    await req(BASE_TX, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({
        businessId: user2BizId,
        direction: 'OUTFLOW',
        category: 'RENT_LEASE',
        amountPaise: 2000000, // ₹20,000
        transactionDate: '2025-05-05',
        description: 'Rent outflow',
      }),
    });

    // Query Engine
    const res = await req(`${BASE_CF}?businessId=${user2BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    const s = res.data?.data?.summary;

    if (s?.totalInflowPaise !== '1475000') return fail('T: Prompt Scenario', `Inflow: ${s?.totalInflowPaise}, expected 1475000`);
    if (s?.totalOutflowPaise !== '2000000') return fail('T: Prompt Scenario', `Outflow: ${s?.totalOutflowPaise}, expected 2000000`);
    if (s?.netCashFlowPaise !== '-525000') return fail('T: Prompt Scenario', `Net: ${s?.netCashFlowPaise}, expected -525000`);
    if (s?.totalReceivablesPaise !== '0') return fail('T: Prompt Scenario', `Receivables: ${s?.totalReceivablesPaise}, expected 0`);

    pass('T: Verified prompt test data (Inflow: ₹14,750, Outflow: ₹20,000, Net: -₹5,250)');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Deterministic Cash Flow Engine Test Suite');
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
