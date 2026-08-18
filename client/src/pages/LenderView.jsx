// ─────────────────────────────────────────────────────────────
//  src/pages/LenderView.jsx
//  Consent-Controlled Read-Only Lender Financial Portal.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import {
  ShieldCheck,
  Building2,
  TrendingUp,
  AlertTriangle,
  Sliders,
  CheckCircle2,
  Loader2,
  Lock,
} from 'lucide-react'
import { getLenderViewApi } from '../services/consent.service'

/** Format paise (BigInt string or number) to Indian Rupee formatting */
function formatRupees(paise) {
  if (paise === null || paise === undefined) return '₹0'
  const val = typeof paise === 'string' ? BigInt(paise) : BigInt(Math.round(paise))
  const rupees = Number(val) / 100
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees)
}

/** Format basis points to percentage string */
function formatBps(bps) {
  if (bps === null || bps === undefined) return '—'
  return `${(bps / 100).toFixed(1)}%`
}

/** Severity Badge Renderer */
function SeverityBadge({ severity }) {
  let colors = 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
  if (severity === 'MEDIUM') colors = 'bg-amber-500/10 text-amber-600 border-amber-500/20'
  if (severity === 'HIGH') colors = 'bg-orange-500/10 text-orange-600 border-orange-500/20'
  if (severity === 'CRITICAL') colors = 'bg-rose-500/10 text-rose-600 border-rose-500/20'

  return (
    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${colors}`}>
      {severity} SEVERITY
    </span>
  )
}

export function LenderView() {
  const { consentId } = useParams()
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    ;(async () => {
      try {
        const res = await getLenderViewApi(consentId)
        setData(res)
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Access denied or invalid consent link')
      } finally {
        setIsLoading(false)
      }
    })()
  }, [consentId])

  if (isLoading) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Verifying data-sharing consent link...</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center p-6 bg-background">
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 max-w-md text-center space-y-4">
          <Lock className="h-10 w-10 text-destructive mx-auto" />
          <h2 className="text-lg font-bold text-foreground">Access Denied</h2>
          <p className="text-xs text-muted-foreground">{error || 'This consent authorization link is invalid, expired, or revoked.'}</p>
        </div>
      </div>
    )
  }

  const { consent, business, cashFlow, risk, stressScenarios, disclaimer } = data

  return (
    <div className="min-h-screen bg-background text-foreground p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Banner: Read-Only Disclaimer */}
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
          <div>
            <h1 className="text-sm font-bold text-foreground uppercase tracking-wider">
              Read-Only Consent-Based Lender View
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">{disclaimer}</p>
          </div>
        </div>
        <span className="shrink-0 text-[10px] font-mono bg-primary/10 text-primary px-2.5 py-1 rounded-full border border-primary/20">
          READ-ONLY ACCESS
        </span>
      </div>

      {/* Consent Details Card */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span className="text-xs font-bold text-foreground">Verified Consent Record</span>
            <span className="text-[10px] bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 px-2 py-0.5 rounded-full font-bold">
              {consent.status}
            </span>
          </div>
          <span className="text-xs font-mono text-muted-foreground">ID: {consent.id}</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs pt-2 border-t border-border">
          <div>
            <span className="text-muted-foreground">Shared With:</span>
            <p className="font-semibold text-foreground">{consent.consumerIdentifier || 'Authorized Lender'}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Purpose:</span>
            <p className="font-semibold text-foreground">{consent.purpose?.replace(/_/g, ' ')}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Granted Date:</span>
            <p className="font-semibold text-foreground">{new Date(consent.grantedAt).toLocaleDateString('en-IN')}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Expiration:</span>
            <p className="font-semibold text-foreground">
              {consent.expiresAt ? new Date(consent.expiresAt).toLocaleDateString('en-IN') : 'No Expiry'}
            </p>
          </div>
        </div>
      </div>

      {/* Module 1: Business Profile */}
      {business && (
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Building2 className="h-5 w-5 text-primary" />
            <h2 className="text-base font-bold text-foreground">MSME Business Profile</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-muted-foreground">Legal Business Name</span>
              <p className="text-sm font-semibold text-foreground">{business.name}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Sector</span>
              <p className="text-sm font-semibold text-foreground">{business.sector}</p>
            </div>
            <div>
              <span className="text-muted-foreground">GSTIN</span>
              <p className="text-sm font-mono text-foreground">{business.gstin || '—'}</p>
            </div>
            <div>
              <span className="text-muted-foreground">PAN</span>
              <p className="text-sm font-mono text-foreground">{business.pan || '—'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Module 2: Cash Flow Summary */}
      {cashFlow && (
        <div className="rounded-xl border border-border bg-card p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h2 className="text-base font-bold text-foreground">Deterministic Cash-Flow Summary</h2>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Engine v{cashFlow.engineVersion}</span>
          </div>

          {/* Opening Balance Rule Banner */}
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground flex items-center justify-between">
            <span>{cashFlow.disclaimer || 'Based on recorded transactions; bank balance not connected.'}</span>
            <span className="font-semibold text-foreground">Recorded Ledger Position: {formatRupees(cashFlow.recordedClosingPositionPaise)}</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Total Inflow</span>
              <p className="text-lg font-bold text-emerald-600">{formatRupees(cashFlow.totalInflowPaise)}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Total Outflow</span>
              <p className="text-lg font-bold text-rose-600">{formatRupees(cashFlow.totalOutflowPaise)}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Net Cash Flow</span>
              <p className="text-lg font-bold text-foreground">{formatRupees(cashFlow.recordedNetCashFlowPaise)}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Working Capital</span>
              <p className="text-lg font-bold text-foreground">{formatRupees(cashFlow.workingCapitalPaise)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Module 3: Invoice Risk Summary */}
      {risk && (
        <div className="rounded-xl border border-border bg-card p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <h2 className="text-base font-bold text-foreground">Invoice Risk Exposure</h2>
            </div>
            <SeverityBadge severity={risk.overallSeverity} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Total Overdue Exposure</span>
              <p className="text-lg font-bold text-rose-600">{formatRupees(risk.totalOverduePaise)}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Customer Concentration</span>
              <p className="text-lg font-bold text-foreground">{formatBps(risk.customerConcentrationBps)}</p>
              <p className="text-[10px] text-muted-foreground truncate">{risk.largestCustomerName || 'Top Customer'}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Single Invoice Concentration</span>
              <p className="text-lg font-bold text-foreground">{formatBps(risk.invoiceConcentrationBps)}</p>
              <p className="text-[10px] text-muted-foreground truncate">{risk.largestInvoiceNumber || 'Top Invoice'}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-background space-y-1">
              <span className="text-xs text-muted-foreground">Cash Flow Pressure Flag</span>
              <p className={`text-lg font-bold ${risk.hasNegativeCashFlowPressure ? 'text-rose-600' : 'text-emerald-600'}`}>
                {risk.hasNegativeCashFlowPressure ? 'HIGH PRESSURE' : 'NORMAL'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Module 4: What-If Stress Scenarios */}
      {stressScenarios && (
        <div className="rounded-xl border border-border bg-card p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-primary" />
              <h2 className="text-base font-bold text-foreground">What-If Stress Simulations (Human-Review Support)</h2>
            </div>
            <span className="text-xs bg-muted px-2.5 py-1 rounded-full text-muted-foreground font-mono">
              6 SCENARIOS
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stressScenarios.map((sc) => (
              <div key={sc.id} className="rounded-xl border border-border p-4 bg-background space-y-3">
                <div className="flex items-start justify-between">
                  <h3 className="text-xs font-bold text-foreground">{sc.name}</h3>
                  <SeverityBadge severity={sc.riskLevel} />
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Cash Impact:</span>
                    <span className="font-semibold text-rose-600">{formatRupees(sc.cashImpactPaise)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Stressed Position:</span>
                    <span className="font-semibold text-foreground">{formatRupees(sc.stressedLedgerPositionPaise)}</span>
                  </div>
                </div>

                <p className="text-[11px] text-muted-foreground border-t border-border pt-2">{sc.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default LenderView
