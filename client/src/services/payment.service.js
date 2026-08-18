// ─────────────────────────────────────────────────────────────
//  src/services/payment.service.js
//  Frontend API service wrapper for Payment endpoints.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * Record a payment against an invoice.
 * Backend endpoint: POST /api/v1/payments
 * @param {Object} data — invoiceId, amountPaise, paymentDate, paymentMethod, reference, notes
 * @returns {Promise<{ payment: Object, invoice: Object, transaction: Object }>}
 */
export async function createPaymentApi(data) {
  const response = await api.post('/payments', data)
  return response.data.data
}

/**
 * List payments for a business (optional invoiceId filter).
 * Backend endpoint: GET /api/v1/payments?businessId=xxx&invoiceId=yyy
 * @param {string} businessId
 * @param {string} [invoiceId]
 * @returns {Promise<{ payments: Array }>}
 */
export async function listPaymentsApi(businessId, invoiceId = null) {
  const params = { businessId }
  if (invoiceId) params.invoiceId = invoiceId

  const response = await api.get('/payments', { params })
  return response.data.data
}

/**
 * Get details for a specific payment.
 * Backend endpoint: GET /api/v1/payments/:id
 * @param {string} id
 * @returns {Promise<{ payment: Object }>}
 */
export async function getPaymentApi(id) {
  const response = await api.get(`/payments/${id}`)
  return response.data.data
}
