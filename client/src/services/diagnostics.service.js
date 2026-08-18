// ─────────────────────────────────────────────────────────────
//  src/services/diagnostics.service.js
//  API helper for deterministic Owner Financial Health Diagnostics.
// ─────────────────────────────────────────────────────────────
import api from './api'

export const getDiagnosticsApi = async (businessId = null, asOfDate = null) => {
  const params = {}
  if (businessId) params.businessId = businessId
  if (asOfDate) params.asOfDate = asOfDate

  const res = await api.get('/diagnostics', { params })
  return res.data?.data
}
