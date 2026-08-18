// ─────────────────────────────────────────────────────────────
//  src/services/risk.service.js
//  Frontend API service wrapper for Risk & Stress Scenario endpoints.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * Get deterministic Invoice Risk Summary for a business.
 * Backend endpoint: GET /api/v1/risk/summary?businessId=xxx
 * @param {string} [businessId]
 * @param {string} [asOfDate]
 * @returns {Promise<{ risk: Object }>}
 */
export async function getRiskSummaryApi(businessId = null, asOfDate = null) {
  const params = {}
  if (businessId) params.businessId = businessId
  if (asOfDate) params.asOfDate = asOfDate

  const response = await api.get('/risk/summary', { params })
  return response.data.data
}

/**
 * Get What-If Stress Scenarios for a business.
 * Backend endpoint: GET /api/v1/risk/stress-scenarios?businessId=xxx
 * @param {string} [businessId]
 * @param {string} [asOfDate]
 * @returns {Promise<{ risk: Object, scenarios: Array }>}
 */
export async function getStressScenariosApi(businessId = null, asOfDate = null) {
  const params = {}
  if (businessId) params.businessId = businessId
  if (asOfDate) params.asOfDate = asOfDate

  const response = await api.get('/risk/stress-scenarios', { params })
  return response.data.data
}
