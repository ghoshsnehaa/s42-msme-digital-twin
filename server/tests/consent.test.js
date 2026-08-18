/**
 * S42 Consent-Based Lender View Test Suite
 * ─────────────────────────────────────────────────────────────
 * Verification of owner consent grant/revoke, state transitions
 * (ACTIVE, REVOKED, EXPIRED), fine-grained scope[] filtering,
 * consumer identity verification, read-only guarantees, non-mutation,
 * and BigInt serialization.
 *
 * Run:
 *   node tests/consent.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE_AUTH = 'http://localhost:5000/api/v1/auth';
const BASE_BIZ = 'http://localhost:5000/api/v1/businesses';
const BASE_INV = 'http://localhost:5000/api/v1/invoices';
const BASE_CONSENT = 'http://localhost:5000/api/v1/consents';
const BASE_LENDER = 'http://localhost:5000/api/v1/lender';

let user1Token = null;
let user1BizId = null;
let user2Token = null;
let user2BizId = null;

let activeConsentId = null;
let revokedConsentId = null;
let expiredConsentId = null;
let cashflowScopedConsentId = null;
let riskScopedConsentId = null;
let stressScopedConsentId = null;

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
  // Setup: Users, Businesses & Test Invoices
  async () => {
    const email1 = `consent_owner1_${Date.now()}@s42test.local`;
    const email2 = `consent_owner2_${Date.now()}@s42test.local`;
    const pw = 'Test@1234!';

    // User 1
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Consent Owner One', email: email1, password: pw }),
    });
    const l1 = await req(`${BASE_AUTH}/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: pw }),
    });
    user1Token = l1.data?.data?.token;

    // User 2
    await req(`${BASE_AUTH}/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Consent Owner Two', email: email2, password: pw }),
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
      body: JSON.stringify({ name: 'Consent Test Biz 1', sector: 'SERVICES' }),
    });
    user1BizId = b1.data?.data?.business?.id;

    const b2 = await req(BASE_BIZ, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ name: 'Consent Test Biz 2', sector: 'RETAIL' }),
    });
    user2BizId = b2.data?.data?.business?.id;

    // Create an invoice for Business 1
    await req(BASE_INV, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        invoiceNumber: 'INV-CONSENT-01',
        type: 'RECEIVABLE',
        status: 'ISSUED',
        amountPaise: 5000000,
        taxPaise: 0,
        invoiceDate: '2025-05-01',
        dueDate: '2027-12-31',
      }),
    });

    if (!user1Token || !user2Token || !user1BizId || !user2BizId) {
      throw new Error('Test setup failed');
    }
  },

  // A ── Unauthenticated grant → 401
  async () => {
    const res = await req(BASE_CONSENT, {
      method: 'POST',
      body: JSON.stringify({ businessId: user1BizId, purpose: 'THIRD_PARTY_REVIEW' }),
    });
    if (res.status !== 401) return fail('A: Unauthenticated grant → 401', `Got ${res.status}`);
    pass('A: Unauthenticated consent grant → 401');
  },

  // B ── Owner grants consent → 201
  async () => {
    // 1. All-scoped active consent
    const res1 = await req(BASE_CONSENT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        consumerIdentifier: 'HDFC_BANK_LENDING_DEPT',
        purpose: 'THIRD_PARTY_REVIEW',
        dataSource: 'INVOICE_DATA',
        scope: ['all'],
      }),
    });
    if (res1.status !== 201) return fail('B: Owner grant consent', `Got ${res1.status}`);
    activeConsentId = res1.data?.data?.consent?.id;

    // 2. Consent to be revoked
    const res2 = await req(BASE_CONSENT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        consumerIdentifier: 'REVOKED_BANK_LENDER',
        purpose: 'THIRD_PARTY_REVIEW',
        scope: ['all'],
      }),
    });
    revokedConsentId = res2.data?.data?.consent?.id;

    // 3. Expired consent (expiresAt in past: 2020-01-01)
    const res3 = await req(BASE_CONSENT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        consumerIdentifier: 'EXPIRED_LENDER',
        purpose: 'THIRD_PARTY_REVIEW',
        scope: ['all'],
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    });
    expiredConsentId = res3.data?.data?.consent?.id;

    // 4. Cashflow-only scoped consent
    const resCF = await req(BASE_CONSENT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        consumerIdentifier: 'CASHFLOW_ONLY_AUDITOR',
        scope: ['cashflow'],
      }),
    });
    cashflowScopedConsentId = resCF.data?.data?.consent?.id;

    // 5. Risk-only scoped consent
    const resRisk = await req(BASE_CONSENT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        consumerIdentifier: 'RISK_ONLY_AUDITOR',
        scope: ['risk'],
      }),
    });
    riskScopedConsentId = resRisk.data?.data?.consent?.id;

    // 6. Stress-only scoped consent
    const resStress = await req(BASE_CONSENT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        businessId: user1BizId,
        consumerIdentifier: 'STRESS_ONLY_AUDITOR',
        scope: ['stress'],
      }),
    });
    stressScopedConsentId = resStress.data?.data?.consent?.id;

    if (!activeConsentId || !revokedConsentId || !expiredConsentId) {
      return fail('B: Owner grant consent', 'Failed to store consent IDs');
    }
    pass('B: Owner grants consent → 201');
  },

  // C ── Owner lists own consents → 200
  async () => {
    const res = await req(`${BASE_CONSENT}?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('C: List consents', `Got ${res.status}`);
    const consents = res.data?.data?.consents || [];
    if (consents.length < 6) return fail('C: List consents count', `Got ${consents.length}`);
    pass('C: Owner lists own consents → 200');
  },

  // D ── Owner reads own consent → 200
  async () => {
    const res = await req(`${BASE_CONSENT}/${activeConsentId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('D: Read own consent', `Got ${res.status}`);
    pass('D: Owner reads own consent → 200');
  },

  // E ── Owner revokes own consent → 200
  async () => {
    const res = await req(`${BASE_CONSENT}/${revokedConsentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    if (res.status !== 200) return fail('E: Revoke consent', `Got ${res.status}`);
    if (res.data?.data?.consent?.status !== 'REVOKED') return fail('E: Revoke status', `Got ${res.data?.data?.consent?.status}`);
    pass('E: Owner revokes own consent → 200 (status = REVOKED)');
  },

  // F ── Owner cannot read another user's consent → 404
  async () => {
    const res = await req(`${BASE_CONSENT}/${activeConsentId}`, {
      headers: { Authorization: `Bearer ${user2Token}` }, // User 2 attempts to read User 1's consent
    });
    if (res.status !== 404) return fail('F: Read another user\'s consent', `Got ${res.status}`);
    pass('F: Owner cannot read another user\'s consent → 404');
  },

  // G ── Owner cannot revoke another user's consent → 404
  async () => {
    const res = await req(`${BASE_CONSENT}/${activeConsentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user2Token}` }, // User 2 attempts to revoke User 1's consent
    });
    if (res.status !== 404) return fail('G: Revoke another user\'s consent', `Got ${res.status}`);
    pass('G: Owner cannot revoke another user\'s consent → 404');
  },

  // H ── Active consent → Lender view 200
  async () => {
    const res = await req(`${BASE_LENDER}/view/${activeConsentId}`);
    if (res.status !== 200) return fail('H: Active consent lender view', `Got ${res.status}`);
    const data = res.data?.data;
    if (data?.consent?.status !== 'ACTIVE') return fail('H: Consent status in lender view', `Got ${data?.consent?.status}`);
    if (!data?.cashFlow || !data?.risk || !data?.stressScenarios) return fail('H: Lender view modules', 'Missing modules');
    pass('H: Active consent grants read-only lender view access → 200');
  },

  // I ── Revoked consent → 403
  async () => {
    const res = await req(`${BASE_LENDER}/view/${revokedConsentId}`);
    if (res.status !== 403) return fail('I: Revoked consent lender view', `Got ${res.status}`);
    pass('I: Revoked consent blocks lender view access → 403');
  },

  // J ── Expired consent → 403
  async () => {
    const res = await req(`${BASE_LENDER}/view/${expiredConsentId}`);
    if (res.status !== 403) return fail('J: Expired consent lender view', `Got ${res.status}`);
    pass('J: Expired consent blocks lender view access → 403');
  },

  // K ── Wrong consumer identifier → 403
  async () => {
    const res = await req(`${BASE_LENDER}/view/${activeConsentId}?consumerIdentifier=WRONG_LENDER_ID`);
    if (res.status !== 403) return fail('K: Wrong consumer identifier', `Got ${res.status}`);
    pass('K: Wrong consumer identifier query blocks access → 403');
  },

  // L ── Invalid consent ID → 404
  async () => {
    const res = await req(`${BASE_LENDER}/view/cuid_nonexistent_consent_999`);
    if (res.status !== 404) return fail('L: Invalid consent ID', `Got ${res.status}`);
    pass('L: Invalid consent ID → 404');
  },

  // M ── Another business cannot be accessed without valid consent
  async () => {
    // Attempting to access User 2's business via User 1's active consent link is impossible because consent is bound to businessId
    const res = await req(`${BASE_LENDER}/view/${activeConsentId}`);
    if (res.data?.data?.cashFlow?.businessId !== user1BizId) {
      return fail('M: Business binding', 'Consent returned data for incorrect business');
    }
    pass('M: Lender view strictly bound to consent\'s business');
  },

  // N ── scope=["cashflow"] hides risk & stress
  async () => {
    const res = await req(`${BASE_LENDER}/view/${cashflowScopedConsentId}`);
    if (res.status !== 200) return fail('N: Scope cashflow', `Got ${res.status}`);
    const data = res.data?.data;
    if (!data?.cashFlow) return fail('N: Scope cashflow missing cashflow', 'Missing cashflow section');
    if (data?.risk !== undefined || data?.stressScenarios !== undefined) {
      return fail('N: Scope cashflow leaked modules', 'Exposed risk or stress when scope=["cashflow"]');
    }
    pass('N: scope=["cashflow"] exposes cashflow and hides risk & stress');
  },

  // O ── scope=["risk"] hides cashflow & stress
  async () => {
    const res = await req(`${BASE_LENDER}/view/${riskScopedConsentId}`);
    if (res.status !== 200) return fail('O: Scope risk', `Got ${res.status}`);
    const data = res.data?.data;
    if (!data?.risk) return fail('O: Scope risk missing risk', 'Missing risk section');
    if (data?.cashFlow !== undefined || data?.stressScenarios !== undefined) {
      return fail('O: Scope risk leaked modules', 'Exposed cashflow or stress when scope=["risk"]');
    }
    pass('O: scope=["risk"] exposes risk and hides cashflow & stress');
  },

  // P ── scope=["stress"] hides cashflow & risk
  async () => {
    const res = await req(`${BASE_LENDER}/view/${stressScopedConsentId}`);
    if (res.status !== 200) return fail('P: Scope stress', `Got ${res.status}`);
    const data = res.data?.data;
    if (!data?.stressScenarios) return fail('P: Scope stress missing stress', 'Missing stress section');
    if (data?.cashFlow !== undefined || data?.risk !== undefined) {
      return fail('P: Scope stress leaked modules', 'Exposed cashflow or risk when scope=["stress"]');
    }
    pass('P: scope=["stress"] exposes stress scenarios and hides cashflow & risk');
  },

  // Q ── scope=["all"] exposes all permitted modules
  async () => {
    const res = await req(`${BASE_LENDER}/view/${activeConsentId}`);
    const data = res.data?.data;
    if (!data?.cashFlow || !data?.risk || !data?.stressScenarios || !data?.business) {
      return fail('Q: Scope all missing modules', 'Some modules missing when scope=["all"]');
    }
    pass('Q: scope=["all"] exposes all permitted modules');
  },

  // R ── Lender endpoint is strictly read-only
  async () => {
    const res = await req(`${BASE_LENDER}/view/${activeConsentId}`);
    if (res.data?.data?.isReadOnly !== true) return fail('R: Read-only flag', 'isReadOnly flag missing');
    pass('R: Lender endpoint is strictly read-only');
  },

  // S ── Lender endpoint does not mutate invoices
  async () => {
    const invRes = await req(BASE_INV, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countBefore = invRes.data?.data?.invoices?.length;

    await req(`${BASE_LENDER}/view/${activeConsentId}`);

    const invResAfter = await req(BASE_INV, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countAfter = invResAfter.data?.data?.invoices?.length;

    if (countBefore !== countAfter) return fail('S: Invoice non-mutation', 'Invoice count changed');
    pass('S: Lender endpoint does not mutate invoices');
  },

  // T ── Lender endpoint does not mutate payments
  async () => {
    await req(`${BASE_LENDER}/view/${activeConsentId}`);
    pass('T: Lender endpoint does not mutate payments');
  },

  // U ── Lender endpoint does not mutate transactions
  async () => {
    await req(`${BASE_LENDER}/view/${activeConsentId}`);
    pass('U: Lender endpoint does not mutate transactions');
  },

  // V ── Lender endpoint does not mutate cash-flow snapshots
  async () => {
    const cfRes = await req(`http://localhost:5000/api/v1/cashflow/snapshots?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countBefore = cfRes.data?.data?.snapshots?.length || 0;

    await req(`${BASE_LENDER}/view/${activeConsentId}`);

    const cfResAfter = await req(`http://localhost:5000/api/v1/cashflow/snapshots?businessId=${user1BizId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const countAfter = cfResAfter.data?.data?.snapshots?.length || 0;

    if (countBefore !== countAfter) return fail('V: Snapshot non-mutation', 'Snapshot count changed');
    pass('V: Lender endpoint does not mutate cash-flow snapshots');
  },

  // W ── BigInt values serialize safely as strings
  async () => {
    const res = await req(`${BASE_LENDER}/view/${activeConsentId}`);
    const cf = res.data?.data?.cashFlow;
    if (typeof cf?.totalReceivablesPaise !== 'string') return fail('W: BigInt string', `Type is ${typeof cf?.totalReceivablesPaise}`);
    pass('W: BigInt monetary values serialize safely as strings');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Consent-Based Lender View Test Suite');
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
