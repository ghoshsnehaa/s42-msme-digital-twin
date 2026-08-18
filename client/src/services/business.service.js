// ─────────────────────────────────────────────────────────────
//  src/services/business.service.js
//  Frontend API service wrapper for Business profile endpoints.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * List all businesses belonging to the authenticated MSME owner.
 * Backend endpoint: GET /api/v1/businesses
 * @returns {Promise<{ businesses: Array }>}
 */
export async function listBusinessesApi() {
  const response = await api.get('/businesses')
  return response.data.data
}

/**
 * Create a new business profile.
 * Backend endpoint: POST /api/v1/businesses
 * @param {Object} data
 * @returns {Promise<{ business: Object }>}
 */
export async function createBusinessApi(data) {
  const response = await api.post('/businesses', data)
  return response.data.data
}

/**
 * Get details for a specific business profile.
 * Backend endpoint: GET /api/v1/businesses/:id
 * @param {string} id
 * @returns {Promise<{ business: Object }>}
 */
export async function getBusinessApi(id) {
  const response = await api.get(`/businesses/${id}`)
  return response.data.data
}

/**
 * Update an existing business profile.
 * Backend endpoint: PATCH /api/v1/businesses/:id
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<{ business: Object }>}
 */
export async function updateBusinessApi(id, data) {
  const response = await api.patch(`/businesses/${id}`, data)
  return response.data.data
}
