// ─────────────────────────────────────────────────────────────
//  src/services/cashflow.service.js
//  Frontend API service wrapper for Cash Flow Digital Twin endpoints.
// ─────────────────────────────────────────────────────────────
import api from './api'

/**
 * Get deterministic cash flow summary for a business.
 * Backend endpoint: GET /api/v1/cashflow?businessId=xxx
 * @param {string} [businessId]
 * @param {string} [asOfDate]
 * @returns {Promise<{ summary: Object }>}
 */
export async function getCashFlowApi(businessId = null, asOfDate = null) {
  const params = {}
  if (businessId) params.businessId = businessId
  if (asOfDate) params.asOfDate = asOfDate

  const response = await api.get('/cashflow', { params })
  return response.data.data
}

/**
 * Record a new CashFlowSnapshot audit record.
 * Backend endpoint: POST /api/v1/cashflow/snapshot
 * @param {string} [businessId]
 * @param {string} [asOfDate]
 * @returns {Promise<{ snapshot: Object }>}
 */
export async function createSnapshotApi(businessId = null, asOfDate = null) {
  const body = {}
  if (businessId) body.businessId = businessId
  if (asOfDate) body.asOfDate = asOfDate

  const response = await api.post('/cashflow/snapshot', body)
  return response.data.data
}

/**
 * List historical audit snapshots for a business.
 * Backend endpoint: GET /api/v1/cashflow/snapshots?businessId=xxx
 * @param {string} [businessId]
 * @returns {Promise<{ snapshots: Array }>}
 */
export async function listSnapshotsApi(businessId = null) {
  const params = {}
  if (businessId) params.businessId = businessId

  const response = await api.get('/cashflow/snapshots', { params })
  return response.data.data
}
