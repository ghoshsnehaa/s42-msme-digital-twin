// ─────────────────────────────────────────────────────────────
//  src/services/auth.service.js
//  Frontend authentication API wrapper using the pre-configured
//  Axios instance in src/services/api.js.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * Register a new MSME owner.
 * Backend endpoint: POST /api/v1/auth/register
 * @param {{ name: string, email: string, phone?: string, password: string }} data
 * @returns {Promise<{ user: Object }>}
 */
export async function registerApi(data) {
  const response = await api.post('/auth/register', data)
  return response.data.data
}

/**
 * Log in an existing user.
 * Backend endpoint: POST /api/v1/auth/login
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: Object }>}
 */
export async function loginApi(credentials) {
  const response = await api.post('/auth/login', credentials)
  return response.data.data
}

/**
 * Fetch profile of currently authenticated user.
 * Backend endpoint: GET /api/v1/auth/me
 * @returns {Promise<{ user: Object }>}
 */
export async function getMeApi() {
  const response = await api.get('/auth/me')
  return response.data.data
}
