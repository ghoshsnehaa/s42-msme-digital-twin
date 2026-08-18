/**
 * S42 Customer API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of Customer CRUD, Tenant Isolation,
 * Zod validation, and two-level ownership authorization.
 *
 * Prerequisites:
 *   • Server running on localhost:5000
 *
 * Run:
 *   node tests/customer.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_CUST = 'http://localhost:5000/api/v1/customers';

// Test state
let user1Token = null;
let user1Id = null;
let user1BizId = null;
let user2Token = null;
let user2Id = null;
let user2BizId = null;
let user1CustId = null;
let user2CustId = null;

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
  // Setup: Register & Login two users, create a business each
  async () => {
    const email1 = `cust_owner1_${Date.now()}@s42test.local`;
    const email2 = `cust_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // Register & Login User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Cust Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;
    user1Id = l1.data?.data?.user?.id;

    // Register & Login User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Cust Owner Two', email: email2, password: pw }),
    });
    const l2 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: pw }),
    });
    user2Token = l2.data?.data?.token;
    user2Id = l2.data?.data?.user?.id;

    if (!user1Token || !user2Token) {
      throw new Error('Test setup failed: could not authenticate test users');
    }

    // Create a business for each user
    const b1 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'User1 Cust Test Biz', sector: 'TRADING' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'User2 Cust Test Biz', sector: 'SERVICES' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    if (!user1BizId || !user2BizId) {
      throw new Error('Test setup failed: could not create test businesses');
    }
  },

  // A ── Unauthenticated GET → 401
  async () => {
    const res = await req(`${BASE_CUST}?businessId=${user1BizId}`, { method: 'GET' });
    if (res.status !== 401) return fail('A: Unauthenticated GET → 401', `Got ${res.status}`);
    pass('A: Unauthenticated GET → 401');
  },

  // B ── Unauthenticated POST → 401
  async () => {
    const res = await req(BASE_CUST, {
      method: 'POST',
      body: JSON.stringify({ businessId: user1BizId, name: 'No Auth Customer' }),
    });
    if (res.status !== 401) return fail('B: Unauthenticated POST → 401', `Got ${res.status}`);
    pass('B: Unauthenticated POST → 401');
  },

  // C ── Valid customer creation → 201
  async () => {
    const res = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        name: 'Acme Corp',
        gstin: '27AAAAA0001A1Z5',
        contactName: 'Raj Sharma',
        contactEmail: 'raj@acmecorp.in',
        contactPhone: '9876543210',
        paymentTermsDays: 45,
        industry: 'Manufacturing',
      }),
    });
    if (res.status !== 201) return fail('C: Valid customer creation → 201', `Got ${res.status}: ${JSON.stringify(res.data)}`);
    user1CustId = res.data?.data?.customer?.id;
    if (!user1CustId) return fail('C: Valid customer creation → 201', 'No customer ID returned');
    pass('C: Valid customer creation → 201');
  },

  // D ── Customer returned with expected fields
  async () => {
    const res = await req(`${BASE_CUST}/${user1CustId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('D: Customer fields present', `Got ${res.status}`);
    const c = res.data?.data?.customer;
    if (!c) return fail('D: Customer fields present', 'No customer object');
    if (c.name !== 'Acme Corp') return fail('D: Customer fields present', `name mismatch: ${c.name}`);
    if (c.businessId !== user1BizId) return fail('D: Customer fields present', 'businessId mismatch');
    if (c.paymentTermsDays !== 45) return fail('D: Customer fields present', `paymentTermsDays: ${c.paymentTermsDays}`);
    pass('D: Customer returned with expected fields');
  },

  // E ── Cannot create customer under another user's business
  async () => {
    const res = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user2BizId, // User 1 tries to use User 2's business
        name: 'Unauthorized Customer',
      }),
    });
    if (res.status !== 404) return fail('E: Cannot create under another user\'s business', `Got ${res.status}`);
    pass('E: Cannot create customer under another user\'s business');
  },

  // Setup: Create a customer for User 2
  async () => {
    const res = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ businessId: user2BizId, name: 'User2 Customer' }),
    });
    user2CustId = res.data?.data?.customer?.id;
  },

  // F ── List returns only authenticated user's customers
  async () => {
    const res = await req(`${BASE_CUST}?businessId=${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('F: List user\'s customers only', `Got ${res.status}`);
    const custs = res.data?.data?.customers || [];
    const hasOther = custs.some((c) => c.id === user2CustId);
    if (hasOther) return fail('F: List user\'s customers only', 'Leaked another user\'s customer');
    pass('F: List returns only authenticated user\'s customers');
  },

  // G ── Get own customer → 200
  async () => {
    const res = await req(`${BASE_CUST}/${user1CustId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('G: Get own customer → 200', `Got ${res.status}`);
    pass('G: Get own customer → 200');
  },

  // H ── Get another user's customer → 404
  async () => {
    const res = await req(`${BASE_CUST}/${user2CustId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 404) return fail('H: Get another user\'s customer → 404', `Got ${res.status}`);
    pass('H: Get another user\'s customer → 404');
  },

  // I ── Update own customer → 200
  async () => {
    const res = await req(`${BASE_CUST}/${user1CustId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ contactName: 'Updated Raj', paymentTermsDays: 60 }),
    });
    if (res.status !== 200) return fail('I: Update own customer → 200', `Got ${res.status}`);
    const c = res.data?.data?.customer;
    if (c?.contactName !== 'Updated Raj') return fail('I: Update own customer → 200', 'contactName not updated');
    if (c?.paymentTermsDays !== 60) return fail('I: Update own customer → 200', 'paymentTermsDays not updated');
    pass('I: Update own customer → 200');
  },

  // J ── Update another user's customer → 404
  async () => {
    const res = await req(`${BASE_CUST}/${user2CustId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Hacked Name' }),
    });
    if (res.status !== 404) return fail('J: Update another user\'s customer → 404', `Got ${res.status}`);
    pass('J: Update another user\'s customer → 404');
  },

  // K ── Invalid payload → 422
  async () => {
    const res = await req(BASE_CUST, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ businessId: user1BizId }), // missing required 'name'
    });
    if (res.status !== 422) return fail('K: Invalid payload → 422', `Got ${res.status}`);
    pass('K: Invalid payload → 422 (missing name)');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Customer API Test Suite');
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
