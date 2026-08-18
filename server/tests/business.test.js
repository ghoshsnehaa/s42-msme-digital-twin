/**
 * S42 Business API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of Business Profile CRUD, Tenant Isolation,
 * Zod validation, and error handling.
 *
 * Prerequisites:
 *   • npm run dev  (server running on localhost:5000)
 *
 * Run:
 *   node tests/business.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';

// Test state
let user1Token = null;
let user1Id = null;
let user2Token = null;
let user2Id = null;
let user1BizId = null;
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
  // Setup: Register & Login User 1 and User 2
  async () => {
    const email1 = `owner1_${Date.now()}@s42test.local`;
    const email2 = `owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // Register User 1
    const r1 = await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Owner One', email: email1, password: pw }),
    });
    user1Id = r1.data?.data?.user?.id;

    // Login User 1
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // Register User 2
    const r2 = await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Owner Two', email: email2, password: pw }),
    });
    user2Id = r2.data?.data?.user?.id;

    // Login User 2
    const l2 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: pw }),
    });
    user2Token = l2.data?.data?.token;

    if (!user1Token || !user2Token) {
      throw new Error('Test setup failed: could not authenticate test users');
    }
  },

  // A ── Unauthenticated GET → 401
  async () => {
    const res = await req(BASE_BIZ, { method: 'GET' });
    if (res.status !== 401) return fail('A: Unauthenticated GET → 401', `Got ${res.status}`);
    pass('A: Unauthenticated GET → 401');
  },

  // B ── Unauthenticated POST → 401
  async () => {
    const res = await req(BASE_BIZ, {
      method: 'POST',
      body: JSON.stringify({ name: 'No Auth Biz' }),
    });
    if (res.status !== 401) return fail('B: Unauthenticated POST → 401', `Got ${res.status}`);
    pass('B: Unauthenticated POST → 401');
  },

  // C & D & E ── Valid business creation → 201 + Correct fields + Owner ID derived
  async () => {
    const payload = {
      name: 'Apex Manufacturing Pvt Ltd',
      gstin: `27AAAAA${Math.floor(1000 + Math.random() * 9000)}A1Z5`,
      pan: `AAAAA${Math.floor(1000 + Math.random() * 9000)}A`,
      sector: 'MANUFACTURING',
      addressLine1: 'Plot 42, MIDC Industrial Area',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411018',
      website: 'https://apex-msme.co.in',
      description: 'Precision components manufacturing for automotive OEM',
      ownerId: 'hacked_fake_owner_id', // Attempted forgery
    };

    const res = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify(payload),
    });

    if (res.status !== 201) return fail('C/D/E: Valid business creation', `Got ${res.status}: ${JSON.stringify(res.data?.error)}`);

    const biz = res.data?.data?.business;
    if (!biz || !biz.id) return fail('C/D/E: Valid business creation', 'No business returned');
    if (biz.name !== payload.name) return fail('D: Business fields match', `Name mismatch: ${biz.name}`);
    if (biz.sector !== payload.sector) return fail('D: Business fields match', `Sector mismatch: ${biz.sector}`);

    // Verify E: ownerId is derived from user1, NOT hacked_fake_owner_id
    if (biz.ownerId !== user1Id) return fail('E: Owner ID derived from auth user', `ownerId was ${biz.ownerId}, expected ${user1Id}`);

    user1BizId = biz.id;
    pass('C: Valid business creation → 201');
    pass('D: Returned object contains correct business fields');
    pass('E: Owner ID derived from authenticated user, ignoring request body');
  },

  // F ── List returns only authenticated user's businesses
  async () => {
    // First create a business for User 2
    const res2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'User 2 Enterprise', sector: 'TRADING' }),
    });
    user2BizId = res2.data?.data?.business?.id;

    // List User 1's businesses
    const list1 = await req(BASE_BIZ, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });

    if (list1.status !== 200) return fail('F: List user businesses', `Got ${list1.status}`);
    const bizList = list1.data?.data?.businesses || [];
    const hasOtherUserBiz = bizList.some((b) => b.id === user2BizId);

    if (hasOtherUserBiz) return fail('F: List user businesses', 'List leaked another user\'s business!');
    pass('F: List returns only authenticated user\'s businesses');
  },

  // G ── Get own business → 200
  async () => {
    const res = await req(`${BASE_BIZ}/${user1BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('G: Get own business → 200', `Got ${res.status}`);
    if (res.data?.data?.business?.id !== user1BizId) return fail('G: Get own business → 200', 'ID mismatch');
    pass('G: Get own business → 200');
  },

  // H ── Access another user's business → 404
  async () => {
    // User 1 attempts to access User 2's business
    const res = await req(`${BASE_BIZ}/${user2BizId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 404) return fail('H: Access another user\'s business → 404', `Got ${res.status}`);
    pass('H: Access another user\'s business → 404 (tenant isolated)');
  },

  // I ── Update own business → 200
  async () => {
    const res = await req(`${BASE_BIZ}/${user1BizId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ city: 'Mumbai', pincode: '400001' }),
    });
    if (res.status !== 200) return fail('I: Update own business → 200', `Got ${res.status}`);
    if (res.data?.data?.business?.city !== 'Mumbai') return fail('I: Update own business → 200', 'City not updated');
    pass('I: Update own business → 200');
  },

  // J ── Update another user's business → 404
  async () => {
    // User 1 attempts to update User 2's business
    const res = await req(`${BASE_BIZ}/${user2BizId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Hacked Name' }),
    });
    if (res.status !== 404) return fail('J: Update another user\'s business → 404', `Got ${res.status}`);
    pass('J: Update another user\'s business → 404 (tenant protected)');
  },

  // K ── Invalid sector → 422
  async () => {
    const res = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Bad Sector Biz', sector: 'NOT_A_REAL_SECTOR' }),
    });
    if (res.status !== 422) return fail('K: Invalid sector → 422', `Got ${res.status}`);
    pass('K: Invalid sector → 422 (Zod enum validation)');
  },

  // L ── Invalid website → 422
  async () => {
    const res = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Bad URL Biz', website: 'not-a-valid-url' }),
    });
    if (res.status !== 422) return fail('L: Invalid website → 422', `Got ${res.status}`);
    pass('L: Invalid website → 422 (Zod URL validation)');
  },

  // M ── Duplicate GSTIN/PAN handled cleanly → 409
  async () => {
    const sharedGstin = `27BBBBB${Math.floor(1000 + Math.random() * 9000)}B1Z9`;

    // First creation
    await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({ name: 'Original GSTIN Biz', gstin: sharedGstin }),
    });

    // Duplicate creation
    const dupRes = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Duplicate GSTIN Biz', gstin: sharedGstin }),
    });

    if (dupRes.status !== 409) return fail('M: Duplicate GSTIN → 409', `Got ${dupRes.status}`);
    pass('M: Duplicate GSTIN/PAN handled cleanly → 409');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Business API Test Suite');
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
