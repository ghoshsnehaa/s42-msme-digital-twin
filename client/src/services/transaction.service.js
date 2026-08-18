// ─────────────────────────────────────────────────────────────
//  src/services/transaction.service.js
//  Frontend API service wrapper for Transaction endpoints.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * Record a standalone manual transaction (salary, rent, tax, etc.).
 * Backend endpoint: POST /api/v1/transactions
 * @param {Object} data — businessId, direction, category, amountPaise, transactionDate, description, reference
 * @returns {Promise<{ transaction: Object }>}
 */
export async function createTransactionApi(data) {
  const response = await api.post('/transactions', data)
  return response.data.data
}

/**
 * List transactions for a business.
 * Backend endpoint: GET /api/v1/transactions?businessId=xxx
 * @param {string} businessId
 * @param {Object} [filters] — direction, category, source
 * @returns {Promise<{ transactions: Array }>}
 */
export async function listTransactionsApi(businessId, filters = {}) {
  const params = { businessId, ...filters }
  const response = await api.get('/transactions', { params })
  return response.data.data
}

/**
 * Get details for a specific transaction.
 * Backend endpoint: GET /api/v1/transactions/:id
 * @param {string} id
 * @returns {Promise<{ transaction: Object }>}
 */
export async function getTransactionApi(id) {
  const response = await api.get(`/transactions/${id}`)
  return response.data.data
}
