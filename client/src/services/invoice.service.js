// ─────────────────────────────────────────────────────────────
//  src/services/invoice.service.js
//  Frontend API service wrapper for Invoice endpoints.
//
//  BIGINT/PAISE CONVENTION:
//  The backend returns monetary fields (amountPaise, taxPaise,
//  paidPaise) as strings to avoid BigInt serialization issues.
//  The frontend should parse these as numbers for display
//  (safe for typical MSME invoice amounts within JS safe range)
//  and convert rupee amounts to paise before sending to the API.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * List all invoices for a business.
 * Backend endpoint: GET /api/v1/invoices?businessId=xxx
 * @param {string} businessId
 * @returns {Promise<{ invoices: Array }>}
 */
export async function listInvoicesApi(businessId) {
  const response = await api.get('/invoices', { params: { businessId } })
  return response.data.data
}

/**
 * Create a new invoice.
 * Backend endpoint: POST /api/v1/invoices
 * @param {Object} data — amountPaise, taxPaise, paidPaise should be integers (paise)
 * @returns {Promise<{ invoice: Object }>}
 */
export async function createInvoiceApi(data) {
  const response = await api.post('/invoices', data)
  return response.data.data
}

/**
 * Get details for a specific invoice.
 * Backend endpoint: GET /api/v1/invoices/:id
 * @param {string} id
 * @returns {Promise<{ invoice: Object }>}
 */
export async function getInvoiceApi(id) {
  const response = await api.get(`/invoices/${id}`)
  return response.data.data
}

/**
 * Update an existing invoice.
 * Backend endpoint: PATCH /api/v1/invoices/:id
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<{ invoice: Object }>}
 */
export async function updateInvoiceApi(id, data) {
  const response = await api.patch(`/invoices/${id}`, data)
  return response.data.data
}
