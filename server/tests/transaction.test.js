/**
 * S42 Transaction API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of standalone manual Transaction creation,
 * list/filter operations, BigInt serialization, and tenant isolation.
 *
 * Prerequisites:
 *   • Server running on localhost:5000
 *
 * Run:
 *   node tests/transaction.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_TX = 'http://localhost:5000/api/v1/transactions';

let user1Token = null;
let user1BizId = null;
let user2Token = null;
let user2BizId = null;
let user1TxId = null;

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
  // Setup: Register & Login two users, create businesses
  async () => {
    const email1 = `tx_owner1_${Date.now()}@s42test.local`;
    const email2 = `tx_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Tx Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Tx Owner Two', email: email2, password: pw }),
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
      body: JSON.stringify({ name: 'Tx Test Biz 1', sector: 'TECHNOLOGY' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Tx Test Biz 2', sector: 'HEALTHCARE' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    if (!user1Token || !user2Token || !user1BizId || !user2BizId) {
      throw new Error('Test setup failed: could not create test users or businesses');
    }
  },

  // A ── Unauthenticated GET → 401
  async () => {
    const res = await req(`${BASE_TX}?businessId=${user1BizId}`, { method: 'GET' });
    if (res.status !== 401) return fail('A: Unauthenticated GET → 401', `Got ${res.status}`);
    pass('A: Unauthenticated GET → 401');
  },

  // B ── Unauthenticated POST → 401
  async () => {
    const res = await req(BASE_TX, {
      method: 'POST',
      body: JSON.stringify({
        businessId: user1BizId,
        direction: 'OUTFLOW',
        category: 'RENT_LEASE',
        amountPaise: 4500000,
        transactionDate: '2025-06-01',
      }),
    });
    if (res.status !== 401) return fail('B: Unauthenticated POST → 401', `Got ${res.status}`);
    pass('B: Unauthenticated POST → 401');
  },

  // C ── Valid standalone manual transaction creation → 201
  async () => {
    const res = await req(BASE_TX, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        direction: 'OUTFLOW',
        category: 'SALARY_WAGES',
        amountPaise: 12500000, // ₹1,25,000
        transactionDate: '2025-06-01',
        description: 'May 2025 staff salaries',
        reference: 'SAL-MAY-2025',
      }),
    });
    if (res.status !== 201) return fail('C: Standalone manual transaction creation → 201', `Got ${res.status}: ${JSON.stringify(res.data)}`);
    const tx = res.data?.data?.transaction;
    user1TxId = tx?.id;
    if (!user1TxId) return fail('C: Standalone manual transaction creation → 201', 'No transaction ID returned');
    if (tx.amountPaise !== '12500000') return fail('C: Standalone manual transaction creation → 201', `amountPaise: ${tx.amountPaise}`);
    if (tx.source !== 'manual') return fail('C: Standalone manual transaction creation → 201', `source: ${tx.source}`);
    pass('C: Valid standalone manual transaction creation → 201');
  },

  // D ── Cannot create transaction under another user's business → 404
  async () => {
    const res = await req(BASE_TX, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user2BizId, // User 2's business!
        direction: 'OUTFLOW',
        category: 'UTILITIES',
        amountPaise: 500000,
        transactionDate: '2025-06-01',
      }),
    });
    if (res.status !== 404) return fail('D: Cannot create under another user\'s business → 404', `Got ${res.status}`);
    pass('D: Cannot create transaction under another user\'s business → 404');
  },

  // E ── List transactions returns authenticated user's transactions → 200
  async () => {
    const res = await req(`${BASE_TX}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('E: List transactions for own business → 200', `Got ${res.status}`);
    const txs = res.data?.data?.transactions || [];
    if (txs.length !== 1) return fail('E: List transactions for own business → 200', `Got ${txs.length} transactions, expected 1`);
    pass('E: List transactions returns authenticated user\'s transactions → 200');
  },

  // F ── List transactions for another user's business → 404
  async () => {
    const res = await req(`${BASE_TX}?businessId=${user2BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 404) return fail('F: List transactions for another user\'s business → 404', `Got ${res.status}`);
    pass('F: List transactions for another user\'s business → 404');
  },

  // G ── Get own transaction → 200
  async () => {
    const res = await req(`${BASE_TX}/${user1TxId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('G: Get own transaction → 200', `Got ${res.status}`);
    pass('G: Get own transaction → 200');
  },

  // H ── Get another user's transaction → 404
  async () => {
    const res = await req(`${BASE_TX}/${user1TxId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user2Token}` }, // User 2 requests User 1's transaction
    });
    if (res.status !== 404) return fail('H: Get another user\'s transaction → 404', `Got ${res.status}`);
    pass('H: Get another user\'s transaction → 404');
  },

  // I ── Invalid direction/category enum → 422
  async () => {
    const res = await req(BASE_TX, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        direction: 'INVALID_DIR',
        category: 'SALARY_WAGES',
        amountPaise: 100000,
        transactionDate: '2025-06-01',
      }),
    });
    if (res.status !== 422) return fail('I: Invalid enum → 422', `Got ${res.status}`);
    pass('I: Invalid direction/category enum → 422');
  },

  // J ── BigInt monetary fields returned as JSON-safe strings → 200
  async () => {
    const res = await req(`${BASE_TX}/${user1TxId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const tx = res.data?.data?.transaction;
    if (typeof tx?.amountPaise !== 'string') return fail('J: Monetary fields as strings', `amountPaise type: ${typeof tx?.amountPaise}`);
    if (tx?.amountPaise !== '12500000') return fail('J: Monetary fields as strings', `amountPaise value: ${tx?.amountPaise}`);
    pass('J: BigInt monetary fields returned as JSON-safe strings');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Transaction API Test Suite');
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
