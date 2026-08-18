// ─────────────────────────────────────────────────────────────
//  src/pages/RiskAnalysis.jsx
//  Deterministic Invoice Risk & What-If Stress Scenario Page.
//
//  FINANCIAL INTEGRITY & VISUAL SEPARATION POLICY:
//  - Clear separation between CURRENT RISK and WHAT-IF SIMULATIONS.
//  - Explicit banner: "Simulations only — real financial records are not altered."
//  - Zero black-box AI scores; fully transparent deterministic metrics.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  Loader2,
  AlertCircle,
  IndianRupee,
  Sliders,
  CheckCircle2,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { listBusinessesApi } from '../services/business.service'
import {
  getRiskSummaryApi,
  getStressScenariosApi,
} from '../services/risk.service'
import { getDiagnosticsApi } from '../services/diagnostics.service'
import { AiInsightsCard } from '../components/AiInsightsCard'

/** Convert paise string or number to formatted rupees */
const paiseToRupees = (paise) => {
  const val = Number(paise || 0)
  return (val / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Format basis points to percentage string (e.g. 2500 -> 25.0%) */
const bpsToPercent = (bps) => {
  if (bps === null || bps === undefined) return '0.0%'
  return `${(Number(bps) / 100).toFixed(1)}%`
}

/** Severity Badge Component */
const SeverityBadge = ({ level }) => {
  const styles = {
    LOW: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    MEDIUM: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
    HIGH: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
    CRITICAL: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
  }
  const currentStyle = styles[level] || styles.LOW
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${currentStyle}`}>
      {level}
    </span>
  )
}

export function RiskAnalysis() {
  const [businessId, setBusinessId] = useState(null)
  const [risk, setRisk] = useState(null)
  const [scenarios, setScenarios] = useState([])

  const [isFetching, setIsFetching] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    ;(async () => {
      try {
        const bizData = await listBusinessesApi()
        if (bizData.businesses && bizData.businesses.length > 0) {
          const biz = bizData.businesses[0]
          setBusinessId(biz.id)
          await loadData(biz.id)
        }
      } catch (err) {
        setError(err.message || 'Failed to load business profile')
      } finally {
        setIsFetching(false)
      }
    })()
  }, [])

  const loadData = async (bizId) => {
    setError(null)
    const [riskData, stressData] = await Promise.all([
      getRiskSummaryApi(bizId),
      getStressScenariosApi(bizId),
      getDiagnosticsApi(bizId),
    ])
    setRisk(riskData.risk)
    setScenarios(stressData.scenarios || [])
  }

  const handleRefresh = async () => {
    if (!businessId) return
    setIsFetching(true)
    try {
      await loadData(businessId)
    } catch (err) {
      setError(err.message || 'Failed to refresh risk analysis')
    } finally {
      setIsFetching(false)
    }
  }

  if (isFetching && !risk) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (!businessId) {
    return (
      <div className="flex flex-col gap-4 p-8 max-w-5xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Invoice Risk & Stress Scenarios</h1>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-sm text-muted-foreground">
          Please create a Business Profile first before performing risk analysis.
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 p-8 max-w-7xl">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Invoice Risk & Stress Scenarios
            </h1>
            <SeverityBadge level={risk?.overallSeverity || 'LOW'} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Deterministic risk exposure analysis & what-if stress simulations from underlying ledger facts.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Analysis
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 1 — CURRENT RISK EXPOSURE
      ───────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h2 className="text-lg font-semibold tracking-tight text-foreground flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Current Risk Exposure
          </h2>
          <span className="text-xs text-muted-foreground">Derived from active ledger state</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Overdue Exposure */}
          <div className="rounded-xl border border-border p-4 bg-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">Overdue Exposure</span>
                <SeverityBadge level={risk?.overdueSeverity || 'LOW'} />
              </div>
              <p className="text-xl font-bold text-foreground flex items-center gap-0.5">
                <IndianRupee className="h-4.5 w-4.5" />
                {paiseToRupees(risk?.totalOverduePaise)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {bpsToPercent(risk?.overduePercentageBps)} of receivables ({risk?.overdueCount || 0} invoices)
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 border-t border-border/60 pt-2">
              {risk?.overdueExplanation}
            </p>
          </div>

          {/* Customer Concentration */}
          <div className="rounded-xl border border-border p-4 bg-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">Customer Concentration</span>
                <SeverityBadge level={risk?.customerSeverity || 'LOW'} />
              </div>
              <p className="text-sm font-bold text-foreground truncate">{risk?.largestCustomerName || 'None'}</p>
              <p className="text-lg font-semibold text-primary flex items-center gap-0.5 mt-0.5">
                <IndianRupee className="h-4 w-4" />
                {paiseToRupees(risk?.largestCustomerExposurePaise)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {bpsToPercent(risk?.customerConcentrationBps)} concentration
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 border-t border-border/60 pt-2">
              {risk?.customerExplanation}
            </p>
          </div>

          {/* Single Invoice Exposure */}
          <div className="rounded-xl border border-border p-4 bg-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">Single Invoice Risk</span>
                <SeverityBadge level={risk?.invoiceSeverity || 'LOW'} />
              </div>
              <p className="text-sm font-bold text-foreground font-mono">
                {risk?.largestInvoiceNumber !== 'None' ? `#${risk?.largestInvoiceNumber}` : 'None'}
              </p>
              <p className="text-lg font-semibold text-primary flex items-center gap-0.5 mt-0.5">
                <IndianRupee className="h-4 w-4" />
                {paiseToRupees(risk?.largestInvoiceExposurePaise)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {bpsToPercent(risk?.invoiceConcentrationBps)} concentration
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 border-t border-border/60 pt-2">
              {risk?.invoiceExplanation}
            </p>
          </div>

          {/* Cash Flow & Payable Pressure */}
          <div className="rounded-xl border border-border p-4 bg-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">Cash-Flow Pressure</span>
                <SeverityBadge level={risk?.cashFlowSeverity || 'LOW'} />
              </div>
              <p className="text-sm font-bold text-foreground">Working Capital</p>
              <p className="text-lg font-semibold text-foreground flex items-center gap-0.5 mt-0.5">
                <IndianRupee className="h-4 w-4" />
                {paiseToRupees(risk?.workingCapitalPaise)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Ledger Position: ₹{paiseToRupees(risk?.recordedClosingPositionPaise)}
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 border-t border-border/60 pt-2">
              {risk?.cashFlowExplanation}
            </p>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 2 — WHAT-IF STRESS SCENARIOS (SIMULATIONS)
      ───────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              What-If Stress Simulations
            </h2>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-blue-500/10 text-blue-600">
              6 Simulations
            </span>
          </div>
        </div>

        {/* Simulation Disclaimer Banner */}
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-4 flex items-center gap-3 text-xs text-foreground">
          <Info className="h-5 w-5 text-blue-500 shrink-0" />
          <div>
            <strong className="text-blue-600">Simulation Mode:</strong> Stress scenarios simulate the impact of payment delays and outflow surges on your liquidity position. <em>These calculations do not mutate real invoices, payments, or transaction records.</em>
          </div>
        </div>

        {/* Scenario Grid / Table */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scenarios.map((sc) => {
            const impactNum = Number(sc.cashImpactPaise || 0)
            const isNegativeImpact = impactNum < 0

            return (
              <div key={sc.id} className="rounded-xl border border-border p-5 bg-card space-y-3 transition-all hover:border-primary/40">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-foreground">{sc.name}</h3>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                        SIMULATION
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{sc.description}</p>
                  </div>
                  <SeverityBadge level={sc.riskLevel} />
                </div>

                <div className="grid grid-cols-3 gap-2 bg-muted/30 p-3 rounded-lg text-xs">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Cash Impact</span>
                    <span className={`font-bold flex items-center ${isNegativeImpact ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {isNegativeImpact ? '-' : '+'}₹{paiseToRupees(Math.abs(impactNum))}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground block">Stressed Cash Position</span>
                    <span className="font-bold text-foreground">
                      ₹{paiseToRupees(sc.stressedLedgerPositionPaise)}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground block">Stressed Ratio</span>
                    <span className="font-semibold text-foreground">
                      {sc.stressedCurrentRatioBps !== null ? `${(Number(sc.stressedCurrentRatioBps) / 10000).toFixed(2)}x` : 'N/A'}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>{sc.explanation}</span>
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 3 — OPTIONAL AI EXPLANATION LAYER
      ───────────────────────────────────────────────────────────── */}
      <AiInsightsCard businessId={businessId} />
    </div>
  )
}

export default RiskAnalysis
