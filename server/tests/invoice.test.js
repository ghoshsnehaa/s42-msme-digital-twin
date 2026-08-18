/**
 * S42 Invoice API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of Invoice CRUD, Tenant Isolation, BigInt
 * serialization, cross-business customer protection, Zod
 * validation, and two-level ownership authorization.
 *
 * Prerequisites:
 *   • Server running on localhost:5000
 *
 * Run:
 *   node tests/invoice.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_CUST = 'http://localhost:5000/api/v1/customers';
const BASE_INV = 'http://localhost:5000/api/v1/invoices';

// Test state
let user1Token = null;
let user1BizId = null;
let user1CustId = null;
let user2Token = null;
let user2BizId = null;
let user2CustId = null;
let user1InvId = null;
let user2InvId = null;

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
  // Setup: Register & Login two users, create businesses and customers
  async () => {
    const email1 = `inv_owner1_${Date.now()}@s42test.local`;
    const email2 = `inv_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Inv Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Inv Owner Two', email: email2, password: pw }),
    });
    const l2 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: pw }),
    });
    user2Token = l2.data?.data?.token;

    if (!user1Token || !user2Token) {
      throw new Error('Test setup failed: could not authenticate test users');
    }

    // Create businesses
    const b1 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Inv Test Biz 1', sector: 'MANUFACTURING' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Inv Test Biz 2', sector: 'RETAIL' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    // Create customers
    const c1 = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId, name: 'User1 Customer' }),
    });
    user1CustId = c1.data?.data?.customer?.id;

    const c2 = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ businessId: user2BizId, name: 'User2 Customer' }),
    });
    user2CustId = c2.data?.data?.customer?.id;

    if (!user1BizId || !user2BizId || !user1CustId || !user2CustId) {
      throw new Error('Test setup failed: could not create test data');
    }
  },

  // A ── Unauthenticated GET → 401
  async () => {
    const res = await req(`${BASE_INV}?businessId=${user1BizId}`, { method: 'GET' });
    if (res.status !== 401) return fail('A: Unauthenticated GET → 401', `Got ${res.status}`);
    pass('A: Unauthenticated GET → 401');
  },

  // B ── Unauthenticated POST → 401
  async () => {
    const res = await req(BASE_INV, {
      method: 'POST',
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-001',
        type: 'RECEIVABLE',
        amountPaise: 100000,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
      }),
    });
    if (res.status !== 401) return fail('B: Unauthenticated POST → 401', `Got ${res.status}`);
    pass('B: Unauthenticated POST → 401');
  },

  // C ── Valid invoice creation → 201
  async () => {
    const invNum = `INV-${Date.now()}`;
    const res = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: invNum,
        customerId: user1CustId,
        type: 'RECEIVABLE',
        amountPaise: 125075,
        taxPaise: 22514,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
        description: 'Test invoice for components',
      }),
    });
    if (res.status !== 201) return fail('C: Valid invoice creation → 201', `Got ${res.status}: ${JSON.stringify(res.data)}`);
    user1InvId = res.data?.data?.invoice?.id;
    if (!user1InvId) return fail('C: Valid invoice creation → 201', 'No invoice ID returned');
    pass('C: Valid invoice creation → 201');
  },

  // D ── Invoice returned with JSON-safe monetary values (strings)
  async () => {
    const res = await req(`${BASE_INV}/${user1InvId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('D: JSON-safe monetary values', `Got ${res.status}`);
    const inv = res.data?.data?.invoice;
    if (!inv) return fail('D: JSON-safe monetary values', 'No invoice object');

    // Monetary values must be strings (BigInt serialization)
    if (typeof inv.amountPaise !== 'string') return fail('D: JSON-safe monetary values', `amountPaise type: ${typeof inv.amountPaise}`);
    if (typeof inv.taxPaise !== 'string') return fail('D: JSON-safe monetary values', `taxPaise type: ${typeof inv.taxPaise}`);
    if (typeof inv.paidPaise !== 'string') return fail('D: JSON-safe monetary values', `paidPaise type: ${typeof inv.paidPaise}`);
    if (inv.amountPaise !== '125075') return fail('D: JSON-safe monetary values', `amountPaise: ${inv.amountPaise}`);
    if (inv.taxPaise !== '22514') return fail('D: JSON-safe monetary values', `taxPaise: ${inv.taxPaise}`);
    if (inv.paidPaise !== '0') return fail('D: JSON-safe monetary values', `paidPaise: ${inv.paidPaise}`);
    pass('D: Invoice returned with JSON-safe monetary values (strings)');
  },

  // E ── Cannot create invoice under another user's business
  async () => {
    const res = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user2BizId,
        invoiceNumber: 'HACK-001',
        type: 'RECEIVABLE',
        amountPaise: 100000,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
      }),
    });
    if (res.status !== 404) return fail('E: Cannot create under another user\'s business', `Got ${res.status}`);
    pass('E: Cannot create invoice under another user\'s business');
  },

  // F ── Cannot attach invoice to another user's customer
  async () => {
    const res = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: `INV-CROSS-${Date.now()}`,
        customerId: user2CustId, // User 2's customer!
        type: 'RECEIVABLE',
        amountPaise: 100000,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
      }),
    });
    if (res.status !== 404) return fail('F: Cannot attach to another user\'s customer', `Got ${res.status}`);
    pass('F: Cannot attach invoice to another user\'s customer');
  },

  // Setup: Create an invoice for User 2
  async () => {
    const res = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({
        businessId: user2BizId,
        invoiceNumber: `INV-U2-${Date.now()}`,
        customerId: user2CustId,
        type: 'PAYABLE',
        amountPaise: 50000,
        invoiceDate: '2025-06-01',
        dueDate: '2025-08-01',
      }),
    });
    user2InvId = res.data?.data?.invoice?.id;
  },

  // G ── List returns only authenticated user's invoices
  async () => {
    const res = await req(`${BASE_INV}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('G: List user\'s invoices only', `Got ${res.status}`);
    const invs = res.data?.data?.invoices || [];
    const hasOther = invs.some((i) => i.id === user2InvId);
    if (hasOther) return fail('G: List user\'s invoices only', 'Leaked another user\'s invoice');
    pass('G: List returns only authenticated user\'s invoices');
  },

  // H ── Get own invoice → 200
  async () => {
    const res = await req(`${BASE_INV}/${user1InvId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('H: Get own invoice → 200', `Got ${res.status}`);
    pass('H: Get own invoice → 200');
  },

  // I ── Get another user's invoice → 404
  async () => {
    const res = await req(`${BASE_INV}/${user2InvId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 404) return fail('I: Get another user\'s invoice → 404', `Got ${res.status}`);
    pass('I: Get another user\'s invoice → 404');
  },

  // J ── Update own invoice → 200
  async () => {
    const res = await req(`${BASE_INV}/${user1InvId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ status: 'ISSUED', description: 'Updated description' }),
    });
    if (res.status !== 200) return fail('J: Update own invoice → 200', `Got ${res.status}: ${JSON.stringify(res.data)}`);
    const inv = res.data?.data?.invoice;
    if (inv?.status !== 'ISSUED') return fail('J: Update own invoice → 200', `status: ${inv?.status}`);
    pass('J: Update own invoice → 200');
  },

  // K ── Update another user's invoice → 404
  async () => {
    const res = await req(`${BASE_INV}/${user2InvId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ status: 'CANCELLED' }),
    });
    if (res.status !== 404) return fail('K: Update another user\'s invoice → 404', `Got ${res.status}`);
    pass('K: Update another user\'s invoice → 404');
  },

  // L ── Invalid enum/value → 422
  async () => {
    const res = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'BAD-ENUM',
        type: 'INVALID_TYPE',
        amountPaise: 100000,
        invoiceDate: '2025-06-01',
        dueDate: '2025-07-01',
      }),
    });
    if (res.status !== 422) return fail('L: Invalid enum → 422', `Got ${res.status}`);
    pass('L: Invalid enum/value → 422');
  },

  // M ── Invalid date/data → 422
  async () => {
    const res = await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'BAD-DATE',
        type: 'RECEIVABLE',
        amountPaise: 100000,
        invoiceDate: 'not-a-date',
        dueDate: '2025-07-01',
      }),
    });
    if (res.status !== 422) return fail('M: Invalid date → 422', `Got ${res.status}`);
    pass('M: Invalid date/data → 422');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Invoice API Test Suite');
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
