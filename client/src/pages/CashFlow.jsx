// ─────────────────────────────────────────────────────────────
//  src/pages/CashFlow.jsx
//  Deterministic Cash-Flow Digital Twin Dashboard for MSMEs.
//
//  FINANCIAL INTEGRITY & LABELING POLICY:
//  - Values come directly from the deterministic backend engine API.
//  - Starting point is labeled "Recorded Ledger Position" (NOT "Bank Balance").
//  - Explicit banner: "Based on recorded transactions; bank balance not connected."
//  - All monetary values formatted cleanly from BigInt paise strings.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Camera,
  Loader2,
  AlertCircle,
  CheckCircle2,
  IndianRupee,
  ShieldAlert,
  History,
  Activity,
  Layers,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { listBusinessesApi } from '../services/business.service'
import {
  getCashFlowApi,
  createSnapshotApi,
  listSnapshotsApi,
} from '../services/cashflow.service'

/** Convert paise string or number to formatted rupees */
const paiseToRupees = (paise) => {
  const val = Number(paise || 0)
  return (val / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Format basis points to decimal ratio string (e.g. 12500 -> 1.25x) */
const formatRatioBps = (bps) => {
  if (bps === null || bps === undefined) return 'N/A (No Payables)'
  const ratio = (Number(bps) / 10000).toFixed(2)
  return `${ratio}x`
}

export function CashFlow() {
  const [businessId, setBusinessId] = useState(null)
  const [summary, setSummary] = useState(null)
  const [snapshots, setSnapshots] = useState([])

  const [isFetching, setIsFetching] = useState(true)
  const [isTakingSnapshot, setIsTakingSnapshot] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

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
    const [cfRes, snapRes] = await Promise.all([
      getCashFlowApi(bizId),
      listSnapshotsApi(bizId),
    ])
    setSummary(cfRes.summary)
    setSnapshots(snapRes.snapshots || [])
  }

  const handleRefresh = async () => {
    if (!businessId) return
    setIsFetching(true)
    setSuccess(null)
    try {
      await loadData(businessId)
      setSuccess('Cash-flow state refreshed from backend engine.')
    } catch (err) {
      setError(err.message || 'Failed to refresh cash flow')
    } finally {
      setIsFetching(false)
    }
  }

  const handleTakeSnapshot = async () => {
    if (!businessId) return
    setIsTakingSnapshot(true)
    setError(null)
    setSuccess(null)
    try {
      const res = await createSnapshotApi(businessId)
      setSnapshots((prev) => [res.snapshot, ...prev])
      setSuccess('Audit snapshot recorded successfully!')
    } catch (err) {
      setError(err.message || 'Failed to record audit snapshot')
    } finally {
      setIsTakingSnapshot(false)
    }
  }

  if (isFetching && !summary) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (!businessId) {
    return (
      <div className="flex flex-col gap-4 p-8 max-w-5xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Cash Flow Digital Twin</h1>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-sm text-muted-foreground">
          Please create a Business Profile first before viewing cash-flow projections.
        </div>
      </div>
    )
  }

  const netFlowNum = Number(summary?.netCashFlowPaise || 0)
  const isNetPositive = netFlowNum >= 0

  return (
    <div className="flex flex-col gap-6 p-8 max-w-7xl">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Cash-Flow Digital Twin
            </h1>
            <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded bg-primary/10 text-primary">
              Engine v{summary?.engineVersion || '1.0.0'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Deterministic financial engine derived strictly from recorded transactions and active invoices.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={handleTakeSnapshot} disabled={isTakingSnapshot}>
            {isTakingSnapshot ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
            ) : (
              <Camera className="h-4 w-4 mr-1.5" />
            )}
            Take Audit Snapshot
          </Button>
        </div>
      </div>

      {/* Mandatory Disclaimer Banner */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-center justify-between text-xs text-foreground">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            <strong>Disclaimer:</strong> {summary?.disclaimer || 'Based on recorded transactions; bank balance not connected.'}
          </span>
        </div>
        <div className="text-muted-foreground text-[10px]">
          As of: {summary?.asOfDate ? new Date(summary.asOfDate).toLocaleString('en-IN') : 'Now'}
        </div>
      </div>

      {/* Status Notifications */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 p-3 text-xs text-accent">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* State Cards Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total Inflow */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Total Inflow</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-emerald-600 flex items-center gap-0.5">
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.totalInflowPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Recorded cash receipts</p>
        </div>

        {/* Total Outflow */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Total Outflow</span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-xl font-bold text-rose-600 flex items-center gap-0.5">
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.totalOutflowPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Recorded cash payments</p>
        </div>

        {/* Net Cash Flow */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Net Cash Flow</span>
            <Activity className="h-4 w-4 text-primary" />
          </div>
          <p className={`text-xl font-bold flex items-center gap-0.5 ${isNetPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.netCashFlowPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Inflow minus Outflow</p>
        </div>

        {/* Recorded Ledger Position */}
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span className="font-semibold text-foreground">Recorded Ledger Position</span>
            <Layers className="h-4 w-4 text-primary" />
          </div>
          <p className="text-xl font-bold text-primary flex items-center gap-0.5">
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.recordedClosingPositionPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Starting ₹0.00 + Net Flow</p>
        </div>
      </div>

      {/* Working Capital & Receivables Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Outstanding Receivables */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Outstanding Receivables</span>
          </div>
          <p className="text-xl font-bold text-foreground flex items-center gap-0.5">
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.totalReceivablesPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Active customer invoices</p>
        </div>

        {/* Outstanding Payables */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Outstanding Payables</span>
          </div>
          <p className="text-xl font-bold text-foreground flex items-center gap-0.5">
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.totalPayablesPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Active vendor invoices</p>
        </div>

        {/* Working Capital */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Working Capital</span>
          </div>
          <p className="text-xl font-bold text-foreground flex items-center gap-0.5">
            <IndianRupee className="h-4.5 w-4.5" />
            {paiseToRupees(summary?.workingCapitalPaise)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Receivables minus Payables</p>
        </div>

        {/* Current Ratio */}
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Current Ratio</span>
          </div>
          <p className="text-xl font-bold text-foreground">
            {formatRatioBps(summary?.currentRatioBps)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">Receivables / Payables</p>
        </div>
      </div>

      {/* Context Metadata */}
      <div className="rounded-xl border border-border p-4 bg-card flex flex-wrap items-center justify-between text-xs gap-4">
        <div>
          <span className="text-muted-foreground">Recorded Transactions Processed: </span>
          <span className="font-semibold text-foreground">{summary?.transactionCount ?? 0}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Active Invoices Processed: </span>
          <span className="font-semibold text-foreground">{summary?.activeInvoiceCount ?? 0}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Calculation Engine: </span>
          <span className="font-semibold text-foreground">Deterministic v{summary?.engineVersion}</span>
        </div>
      </div>

      {/* Historical Audit Snapshots Table */}
      <div className="rounded-xl border border-border p-6 bg-card space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Audit Snapshot History</h2>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              {snapshots.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Point-in-time calculation logs for audit compliance and performance.
          </p>
        </div>

        {snapshots.length === 0 ? (
          <div className="rounded-lg border border-border p-8 text-center text-xs text-muted-foreground">
            No audit snapshots recorded yet. Click &quot;Take Audit Snapshot&quot; to save a point-in-time record.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Snapshot Date</th>
                  <th className="py-2.5 px-3 font-semibold">Ledger Position</th>
                  <th className="py-2.5 px-3 font-semibold">Receivables</th>
                  <th className="py-2.5 px-3 font-semibold">Payables</th>
                  <th className="py-2.5 px-3 font-semibold">Working Capital</th>
                  <th className="py-2.5 px-3 font-semibold">Current Ratio</th>
                  <th className="py-2.5 px-3 font-semibold">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {snapshots.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-foreground">
                      {s.snapshotDate ? new Date(s.snapshotDate).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-primary">
                      ₹{paiseToRupees(s.closingBalancePaise)}
                    </td>
                    <td className="py-2.5 px-3 text-foreground">
                      ₹{paiseToRupees(s.totalReceivablesPaise)}
                    </td>
                    <td className="py-2.5 px-3 text-foreground">
                      ₹{paiseToRupees(s.totalPayablesPaise)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-foreground">
                      ₹{paiseToRupees(s.workingCapitalPaise)}
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">
                      {formatRatioBps(s.currentRatioBps)}
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground font-mono text-[10px]">
                      v{s.engineVersion}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default CashFlow
