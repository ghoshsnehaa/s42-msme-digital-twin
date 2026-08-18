/**
 * S42 Payment API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of Payment recording, atomic invoice updates,
 * auto-created transactions, overpayment prevention, BigInt
 * serialization, and tenant isolation.
 *
 * Prerequisites:
 *   • Server running on localhost:5000
 *
 * Run:
 *   node tests/payment.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_INV = 'http://localhost:5000/api/v1/invoices';
const BASE_PAY = 'http://localhost:5000/api/v1/payments';
const BASE_TX = 'http://localhost:5000/api/v1/transactions';

let user1Token = null;
let user1BizId = null;
let user1InvId = null; // RECEIVABLE: amount=100000, tax=18000 (total=118000)
let user2Token = null;
let user2BizId = null;
let user2InvId = null;
let user1PayId = null;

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
  // Setup: Register & Login two users, create businesses & invoices
  async () => {
    const email1 = `pay_owner1_${Date.now()}@s42test.local`;
    const email2 = `pay_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Pay Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Pay Owner Two', email: email2, password: pw }),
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
      body: JSON.stringify({ name: 'Pay Test Biz 1', sector: 'SERVICES' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Pay Test Biz 2', sector: 'RETAIL' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    // Invoices (Total = 100000 + 18000 = 118000 paise)
    const i1 = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: `INV-PAY-1-${Date.now()}`,
        type: 'RECEIVABLE',
        amountPaise: 100000,
        taxPaise: 18000,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
      }),
    });
    user1InvId = i1.data?.data?.invoice?.id;

    const i2 = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({
        businessId: user2BizId,
        invoiceNumber: `INV-PAY-2-${Date.now()}`,
        type: 'PAYABLE',
        amountPaise: 50000,
        taxPaise: 0,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
      }),
    });
    user2InvId = i2.data?.data?.invoice?.id;

    if (!user1Token || !user2Token || !user1InvId || !user2InvId) {
      throw new Error('Test setup failed: could not create test users or invoices');
    }
  },

  // A ── Unauthenticated GET → 401
  async () => {
    const res = await req(`${BASE_PAY}?businessId=${user1BizId}`, { method: 'GET' });
    if (res.status !== 401) return fail('A: Unauthenticated GET → 401', `Got ${res.status}`);
    pass('A: Unauthenticated GET → 401');
  },

  // B ── Unauthenticated POST → 401
  async () => {
    const res = await req(BASE_PAY, {
      method: 'POST',
      body: JSON.stringify({
        invoiceId: user1InvId,
        amountPaise: 50000,
        paymentDate: '2025-06-05',
      }),
    });
    if (res.status !== 401) return fail('B: Unauthenticated POST → 401', `Got ${res.status}`);
    pass('B: Unauthenticated POST → 401');
  },

  // C ── Valid partial payment creation → 201
  async () => {
    const res = await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: user1InvId,
        amountPaise: 50000, // Partial payment (50000 of 118000)
        paymentDate: '2025-06-05',
        paymentMethod: 'NEFT',
        reference: 'UTR123456789',
        notes: 'First installment',
      }),
    });
    if (res.status !== 201) return fail('C: Partial payment creation → 201', `Got ${res.status}: ${JSON.stringify(res.data)}`);
    
    const { payment, invoice, transaction } = res.data?.data || {};
    user1PayId = payment?.id;

    if (!user1PayId) return fail('C: Partial payment creation → 201', 'No payment ID returned');
    if (invoice?.paidPaise !== '50000') return fail('C: Partial payment creation → 201', `Invoice paidPaise: ${invoice?.paidPaise}`);
    if (invoice?.status !== 'PARTIALLY_PAID') return fail('C: Partial payment creation → 201', `Invoice status: ${invoice?.status}`);
    
    // Auto-transaction checks
    if (!transaction) return fail('C: Partial payment creation → 201', 'No auto-transaction returned');
    if (transaction.direction !== 'INFLOW') return fail('C: Partial payment creation → 201', `Tx direction: ${transaction.direction}`);
    if (transaction.category !== 'INVOICE_RECEIPT') return fail('C: Partial payment creation → 201', `Tx category: ${transaction.category}`);
    if (transaction.source !== 'payment_auto') return fail('C: Partial payment creation → 201', `Tx source: ${transaction.source}`);
    if (transaction.paymentId !== user1PayId) return fail('C: Partial payment creation → 201', `Tx paymentId mismatch`);

    pass('C: Valid partial payment creation → 201 (updates invoice paidPaise/status & auto-creates INFLOW transaction)');
  },

  // D ── Overpayment attempt → 422
  async () => {
    // Current paid: 50000, Total: 118000, Remaining: 68000
    // Try to pay 70000 (exceeds remaining 68000)
    const res = await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: user1InvId,
        amountPaise: 70000,
        paymentDate: '2025-06-06',
      }),
    });
    if (res.status !== 422) return fail('D: Overpayment attempt → 422', `Got ${res.status}`);
    pass('D: Overpayment attempt → 422');
  },

  // E ── Zero/negative payment attempt → 422
  async () => {
    const res = await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: user1InvId,
        amountPaise: 0,
        paymentDate: '2025-06-06',
      }),
    });
    if (res.status !== 422) return fail('E: Zero payment attempt → 422', `Got ${res.status}`);
    pass('E: Zero/negative payment attempt → 422');
  },

  // F ── Payment for another user's invoice → 404
  async () => {
    const res = await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: user2InvId, // User 2's invoice!
        amountPaise: 10000,
        paymentDate: '2025-06-06',
      }),
    });
    if (res.status !== 404) return fail('F: Payment for another user\'s invoice → 404', `Got ${res.status}`);
    pass('F: Payment for another user\'s invoice → 404');
  },

  // G ── Full payment settlement → 201 (Status becomes PAID)
  async () => {
    // Pay remaining 68000
    const res = await req(BASE_PAY, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        invoiceId: user1InvId,
        amountPaise: 68000,
        paymentDate: '2025-06-10',
        paymentMethod: 'UPI',
      }),
    });
    if (res.status !== 201) return fail('G: Full payment settlement → 201', `Got ${res.status}`);
    const inv = res.data?.data?.invoice;
    if (inv?.paidPaise !== '118000') return fail('G: Full payment settlement → 201', `paidPaise: ${inv?.paidPaise}`);
    if (inv?.status !== 'PAID') return fail('G: Full payment settlement → 201', `status: ${inv?.status}`);
    pass('G: Full payment settlement → 201 (sets invoice status to PAID)');
  },

  // H ── List payments for own business → 200
  async () => {
    const res = await req(`${BASE_PAY}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('H: List payments for own business → 200', `Got ${res.status}`);
    const payments = res.data?.data?.payments || [];
    if (payments.length !== 2) return fail('H: List payments for own business → 200', `Got ${payments.length} payments, expected 2`);
    pass('H: List payments for own business → 200');
  },

  // I ── List payments for another user's business → 404
  async () => {
    const res = await req(`${BASE_PAY}?businessId=${user2BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 404) return fail('I: List payments for another user\'s business → 404', `Got ${res.status}`);
    pass('I: List payments for another user\'s business → 404');
  },

  // J ── Get own payment → 200
  async () => {
    const res = await req(`${BASE_PAY}/${user1PayId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('J: Get own payment → 200', `Got ${res.status}`);
    pass('J: Get own payment → 200');
  },

  // K ── Get another user's payment → 404
  async () => {
    const res = await req(`${BASE_PAY}/${user1PayId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user2Token}` }, // User 2 requests User 1's payment
    });
    if (res.status !== 404) return fail('K: Get another user\'s payment → 404', `Got ${res.status}`);
    pass('K: Get another user\'s payment → 404');
  },

  // L ── Monetary fields returned as JSON-safe strings → 200
  async () => {
    const res = await req(`${BASE_PAY}/${user1PayId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const p = res.data?.data?.payment;
    if (typeof p?.amountPaise !== 'string') return fail('L: Monetary fields as strings', `amountPaise type: ${typeof p?.amountPaise}`);
    if (p?.amountPaise !== '50000') return fail('L: Monetary fields as strings', `amountPaise value: ${p?.amountPaise}`);
    pass('L: Monetary fields returned as JSON-safe strings');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Payment API Test Suite');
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
