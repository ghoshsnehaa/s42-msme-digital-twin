// ─────────────────────────────────────────────────────────────
//  src/services/consent.service.js
//  Frontend API service wrapper for Owner Consent management and Lender View.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * Owner grants a new data consent.
 * Backend endpoint: POST /api/v1/consents
 */
export async function grantConsentApi(data) {
  const response = await api.post('/consents', data)
  return response.data.data
}

/**
 * Owner lists consents for a business.
 * Backend endpoint: GET /api/v1/consents?businessId=xxx
 */
export async function listConsentsApi(businessId = null) {
  const params = {}
  if (businessId) params.businessId = businessId

  const response = await api.get('/consents', { params })
  return response.data.data
}

/**
 * Owner gets a single consent details.
 * Backend endpoint: GET /api/v1/consents/:id
 */
export async function getConsentApi(consentId) {
  const response = await api.get(`/consents/${consentId}`)
  return response.data.data
}

/**
 * Owner revokes a consent.
 * Backend endpoint: DELETE /api/v1/consents/:id
 */
export async function revokeConsentApi(consentId) {
  const response = await api.delete(`/consents/${consentId}`)
  return response.data.data
}

/**
 * Read-Only Lender View endpoint.
 * Backend endpoint: GET /api/v1/lender/view/:consentId
 */
export async function getLenderViewApi(consentId, consumerIdentifier = null, purpose = null) {
  const params = {}
  if (consumerIdentifier) params.consumerIdentifier = consumerIdentifier
  if (purpose) params.purpose = purpose

  const response = await api.get(`/lender/view/${consentId}`, { params })
  return response.data.data
}
