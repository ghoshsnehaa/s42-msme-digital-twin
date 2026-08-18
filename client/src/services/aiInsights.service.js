// ─────────────────────────────────────────────────────────────
//  src/services/aiInsights.service.js
//  API helper for optional Owner AI Financial Insights endpoint.
// ─────────────────────────────────────────────────────────────
import api from './api'

export const getAiInsightsApi = async (businessId = null, asOfDate = null) => {
  const params = {}
  if (businessId) params.businessId = businessId
  if (asOfDate) params.asOfDate = asOfDate

  const res = await api.get('/insights/ai', { params })
  return res.data
}
