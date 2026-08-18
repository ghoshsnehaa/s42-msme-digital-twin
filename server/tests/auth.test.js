/**
 * S42 Auth API Test Suite
 * ─────────────────────────────────────────────────────────────
 * Runs 10 test cases against the live server on localhost:5000.
 * Uses native fetch (Node.js 18+).
 *
 * Prerequisites:
 *   • npm run dev  (server must be running)
 *
 * Run:
 *   node tests/auth.test.js
 * ─────────────────────────────────────────────────────────────
 */

const BASE = 'http://localhost:5000/api/v1/auth';

// Use a unique email per test run to avoid conflicts across runs
const UNIQUE_EMAIL = `tester_${Date.now()}@s42test.local`;
const VALID_PASSWORD = 'Test@1234!';

let savedToken = null;
const results = [];

// ── Helpers ───────────────────────────────────────────────────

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
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

// ── Test cases ────────────────────────────────────────────────

const tests = [
  // A ── Register valid user → 201
  async () => {
    const res = await req(`${BASE}/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'S42 Tester',
        email: UNIQUE_EMAIL,
        password: VALID_PASSWORD,
      }),
    });
    if (res.status !== 201) return fail('A: Register valid user → 201', `Got ${res.status}: ${JSON.stringify(res.data?.error)}`);
    if (res.data?.data?.user?.passwordHash !== undefined) return fail('A: Register valid user → 201', 'passwordHash present in response!');
    if (!res.data?.data?.user?.id) return fail('A: Register valid user → 201', 'No user.id in response');
    pass('A: Register valid user → 201');
  },

  // B ── Register duplicate email → 409
  async () => {
    const res = await req(`${BASE}/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate',
        email: UNIQUE_EMAIL,
        password: VALID_PASSWORD,
      }),
    });
    if (res.status !== 409) return fail('B: Duplicate email → 409', `Got ${res.status}`);
    pass('B: Duplicate email → 409');
  },

  // C ── Register invalid email → 422
  async () => {
    const res = await req(`${BASE}/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bad Email',
        email: 'not-an-email',
        password: VALID_PASSWORD,
      }),
    });
    if (res.status !== 422) return fail('C: Invalid email → 422', `Got ${res.status}`);
    pass('C: Invalid email → 422 (Zod validation)');
  },

  // D ── Register weak password → 422
  async () => {
    const res = await req(`${BASE}/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Weak Pass',
        email: `weakpw_${Date.now()}@s42test.local`,
        password: 'weak',
      }),
    });
    if (res.status !== 422) return fail('D: Weak password → 422', `Got ${res.status}`);
    pass('D: Weak password → 422 (Zod validation)');
  },

  // E ── Login valid credentials → 200 + token
  async () => {
    const res = await req(`${BASE}/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: UNIQUE_EMAIL,
        password: VALID_PASSWORD,
      }),
    });
    if (res.status !== 200) return fail('E: Login valid → 200 + token', `Got ${res.status}: ${JSON.stringify(res.data?.error)}`);
    if (!res.data?.data?.token) return fail('E: Login valid → 200 + token', 'No token in response');
    if (res.data?.data?.user?.passwordHash !== undefined) return fail('E: Login valid → 200 + token', 'passwordHash present in response!');
    savedToken = res.data.data.token;
    pass('E: Login valid credentials → 200 + token');
  },

  // F ── Login invalid credentials → 401
  async () => {
    const res = await req(`${BASE}/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: UNIQUE_EMAIL,
        password: 'WrongPass!99',
      }),
    });
    if (res.status !== 401) return fail('F: Login invalid → 401', `Got ${res.status}`);
    pass('F: Login invalid credentials → 401');
  },

  // G ── GET /me without token → 401
  async () => {
    const res = await req(`${BASE}/me`, { method: 'GET' });
    if (res.status !== 401) return fail('G: GET /me no token → 401', `Got ${res.status}`);
    pass('G: GET /me without token → 401');
  },

  // H ── GET /me with valid token → 200
  async () => {
    if (!savedToken) return fail('H: GET /me valid token → 200', 'No token (test E failed)');
    const res = await req(`${BASE}/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${savedToken}` },
    });
    if (res.status !== 200) return fail('H: GET /me valid token → 200', `Got ${res.status}`);
    if (res.data?.data?.user?.passwordHash !== undefined) return fail('H: GET /me valid token → 200', 'passwordHash present in response!');
    if (!res.data?.data?.user?.id) return fail('H: GET /me valid token → 200', 'No user.id in response');
    pass('H: GET /me with valid token → 200');
  },

  // I ── GET /me with invalid token → 401
  async () => {
    const res = await req(`${BASE}/me`, {
      method: 'GET',
      headers: { Authorization: 'Bearer this.is.not.a.valid.jwt' },
    });
    if (res.status !== 401) return fail('I: GET /me invalid token → 401', `Got ${res.status}`);
    pass('I: GET /me with invalid token → 401');
  },

  // J ── Login non-existent email → 401
  async () => {
    const res = await req(`${BASE}/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: `nonexistent_${Date.now()}@s42test.local`,
        password: VALID_PASSWORD,
      }),
    });
    if (res.status !== 401) return fail('J: Login non-existent email → 401', `Got ${res.status}`);
    if (res.data?.error?.message !== 'Invalid email or password') {
      return fail('J: Login non-existent email → 401', `Revealed detailed error: ${res.data?.error?.message}`);
    }
    pass('J: Login non-existent email → 401 (generic message)');
  },
];

// ── Runner ────────────────────────────────────────────────────

(async () => {
  console.log('\n🧪  S42 — Auth API Test Suite');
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
