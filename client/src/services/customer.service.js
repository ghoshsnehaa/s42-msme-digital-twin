// ─────────────────────────────────────────────────────────────
//  src/services/customer.service.js
//  Frontend API service wrapper for Customer endpoints.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * List all customers for a business.
 * Backend endpoint: GET /api/v1/customers?businessId=xxx
 * @param {string} businessId
 * @returns {Promise<{ customers: Array }>}
 */
export async function listCustomersApi(businessId) {
  const response = await api.get('/customers', { params: { businessId } })
  return response.data.data
}

/**
 * Create a new customer.
 * Backend endpoint: POST /api/v1/customers
 * @param {Object} data
 * @returns {Promise<{ customer: Object }>}
 */
export async function createCustomerApi(data) {
  const response = await api.post('/customers', data)
  return response.data.data
}

/**
 * Get details for a specific customer.
 * Backend endpoint: GET /api/v1/customers/:id
 * @param {string} id
 * @returns {Promise<{ customer: Object }>}
 */
export async function getCustomerApi(id) {
  const response = await api.get(`/customers/${id}`)
  return response.data.data
}

/**
 * Update an existing customer.
 * Backend endpoint: PATCH /api/v1/customers/:id
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<{ customer: Object }>}
 */
export async function updateCustomerApi(id, data) {
  const response = await api.patch(`/customers/${id}`, data)
  return response.data.data
}
