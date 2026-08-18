// ─────────────────────────────────────────────────────────────
//  src/pages/Consents.jsx
//  MSME Owner Data-Sharing Consent Management Page.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  ShieldCheck,
  Plus,
  Trash2,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Lock,
  Eye,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import { listBusinessesApi } from '../services/business.service'
import {
  grantConsentApi,
  listConsentsApi,
  revokeConsentApi,
} from '../services/consent.service'

const inputClass =
  'w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all'

const PURPOSE_OPTIONS = [
  { value: 'THIRD_PARTY_REVIEW', label: 'Third-Party Lender / Credit Review' },
  { value: 'WORKING_CAPITAL_REPORT', label: 'Working Capital Report' },
  { value: 'INVOICE_RISK_ASSESSMENT', label: 'Invoice Concentration Risk Assessment' },
  { value: 'CASH_FLOW_ANALYSIS', label: 'Cash Flow Analysis' },
  { value: 'DATA_EXPORT', label: 'Owner Data Export' },
  { value: 'OTHER', label: 'Other Purpose' },
]

const DATA_SOURCE_OPTIONS = [
  { value: 'INVOICE_DATA', label: 'Invoice & Payment Data' },
  { value: 'BANK_STATEMENT', label: 'Bank Statement' },
  { value: 'GST_PORTAL', label: 'GST Portal Returns' },
  { value: 'ACCOUNTING_SOFTWARE', label: 'Accounting Software' },
  { value: 'MANUAL_IMPORT', label: 'Manual Spreadsheet Upload' },
  { value: 'UPI_STATEMENT', label: 'UPI Statement' },
  { value: 'OTHER', label: 'Other Source' },
]

const SCOPE_OPTIONS = [
  { id: 'all', label: 'Full Access (All Modules)' },
  { id: 'business_profile', label: 'Business Profile Metadata' },
  { id: 'cashflow', label: 'Cash Flow Digital Twin Summary' },
  { id: 'risk', label: 'Invoice Risk Exposure Analysis' },
  { id: 'stress', label: 'What-If Stress Scenario Simulations' },
]

export function Consents() {
  const [businessId, setBusinessId] = useState(null)
  const [consents, setConsents] = useState([])
  const [isGranting, setIsGranting] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  const [isFetching, setIsFetching] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [form, setForm] = useState({
    consumerIdentifier: '',
    purpose: 'THIRD_PARTY_REVIEW',
    dataSource: 'INVOICE_DATA',
    scope: ['all'],
    expiresAt: '',
  })

  useEffect(() => {
    ;(async () => {
      try {
        const bizData = await listBusinessesApi()
        if (bizData.businesses && bizData.businesses.length > 0) {
          const biz = bizData.businesses[0]
          setBusinessId(biz.id)
          await loadConsents(biz.id)
        }
      } catch (err) {
        setError(err.message || 'Failed to load business profile')
      } finally {
        setIsFetching(false)
      }
    })()
  }, [])

  const loadConsents = async (bizId) => {
    const data = await listConsentsApi(bizId)
    setConsents(data.consents || [])
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleScopeToggle = (scopeId) => {
    setForm((prev) => {
      let updated = [...prev.scope]
      if (scopeId === 'all') {
        updated = ['all']
      } else {
        updated = updated.filter((s) => s !== 'all')
        if (updated.includes(scopeId)) {
          updated = updated.filter((s) => s !== scopeId)
        } else {
          updated.push(scopeId)
        }
        if (updated.length === 0) updated = ['all']
      }
      return { ...prev, scope: updated }
    })
  }

  const openGrantModal = () => {
    setIsGranting(true)
    setError(null)
    setSuccess(null)
    setForm({
      consumerIdentifier: '',
      purpose: 'THIRD_PARTY_REVIEW',
      dataSource: 'INVOICE_DATA',
      scope: ['all'],
      expiresAt: '',
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)
    setSuccess(null)

    const payload = {
      businessId,
      consumerIdentifier: form.consumerIdentifier.trim() || undefined,
      purpose: form.purpose,
      dataSource: form.dataSource,
      scope: form.scope,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
    }

    try {
      const res = await grantConsentApi(payload)
      setConsents((prev) => [res.consent, ...prev])
      setIsGranting(false)
      setSuccess('Data consent granted successfully!')
    } catch (err) {
      setError(err.message || 'Failed to grant consent')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRevoke = async (consentId) => {
    if (!window.confirm('Are you sure you want to revoke this consent? Third-party lender access will be blocked immediately.')) {
      return
    }
    setError(null)
    setSuccess(null)
    try {
      const res = await revokeConsentApi(consentId)
      setConsents((prev) =>
        prev.map((c) => (c.id === consentId ? { ...c, ...res.consent, computedStatus: 'REVOKED', isActive: false } : c)),
      )
      setSuccess('Consent revoked. Access blocked immediately.')
    } catch (err) {
      setError(err.message || 'Failed to revoke consent')
    }
  }

  const copyLenderLink = (consentId) => {
    const url = `${window.location.origin}/lender-view/${consentId}`
    navigator.clipboard.writeText(url)
    setCopiedId(consentId)
    setTimeout(() => setCopiedId(null), 2500)
  }

  if (isFetching) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (!businessId) {
    return (
      <div className="flex flex-col gap-4 p-8 max-w-5xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Data Consents</h1>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-sm text-muted-foreground">
          Please create a Business Profile first before managing data consents.
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-8 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Data Consents</h1>
          <span className="ml-2 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {consents.length}
          </span>
        </div>
        <Button size="sm" onClick={openGrantModal}>
          <Plus className="h-4 w-4 mr-1.5" />
          Grant New Consent
        </Button>
      </div>

      {/* Notifications */}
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

      {/* Consents List */}
      <div className="flex gap-6">
        <div className={`flex-1 space-y-4 ${isGranting ? 'max-w-md' : ''}`}>
          {consents.length === 0 ? (
            <div className="rounded-xl border border-border p-12 text-center bg-card">
              <Lock className="h-8 w-8 text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="text-sm text-muted-foreground">No data consents granted yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Grant consent to share a read-only view of your financial twin with trusted lenders or auditors.
              </p>
            </div>
          ) : (
            consents.map((c) => {
              const status = c.computedStatus || c.status
              const isActive = status === 'ACTIVE'
              const isRevoked = status === 'REVOKED'

              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-border p-5 bg-card space-y-3 transition-all hover:border-primary/40"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground">
                          {c.consumerIdentifier || 'Unnamed Consumer / Lender'}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isActive
                              ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                              : isRevoked
                              ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Purpose: <span className="text-foreground font-medium">{c.purpose.replace(/_/g, ' ')}</span> · Source: <span className="text-foreground font-medium">{c.dataSource.replace(/_/g, ' ')}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isActive && (
                        <>
                          <Button variant="outline" size="xs" onClick={() => copyLenderLink(c.id)}>
                            {copiedId === c.id ? (
                              <Check className="h-3.5 w-3.5 mr-1 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 mr-1" />
                            )}
                            {copiedId === c.id ? 'Copied!' : 'Copy Link'}
                          </Button>
                          <a
                            href={`/lender-view/${c.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </a>
                          <Button variant="destructive" size="xs" onClick={() => handleRevoke(c.id)}>
                            <Trash2 className="h-3.5 w-3.5 mr-1" />
                            Revoke
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-xs text-muted-foreground border-t border-border pt-2 gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-foreground">Scope:</span>
                      {(c.scope || ['all']).map((sc) => (
                        <span key={sc} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                          {sc}
                        </span>
                      ))}
                    </div>
                    <div>
                      <span>Granted: {c.grantedAt ? new Date(c.grantedAt).toLocaleDateString('en-IN') : '—'}</span>
                      {c.expiresAt && <span className="ml-3">Expires: {new Date(c.expiresAt).toLocaleDateString('en-IN')}</span>}
                      {c.revokedAt && <span className="ml-3 text-rose-500">Revoked: {new Date(c.revokedAt).toLocaleDateString('en-IN')}</span>}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Grant Consent Form Panel */}
        {isGranting && (
          <Card className="flex-1 max-w-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-lg">Grant Data Consent</CardTitle>
                <CardDescription>Authorize a read-only lender view of your financial twin</CardDescription>
              </div>
              <button onClick={() => setIsGranting(false)} className="p-1 rounded hover:bg-muted transition-colors">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </CardHeader>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="consent-consumer" className="text-xs font-medium text-foreground">
                    Consumer / Lender Identifier
                  </label>
                  <input
                    id="consent-consumer"
                    name="consumerIdentifier"
                    type="text"
                    value={form.consumerIdentifier}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="e.g. HDFC Bank Lending Dept / Auditor Name"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="consent-purpose" className="text-xs font-medium text-foreground">
                      Purpose <span className="text-destructive">*</span>
                    </label>
                    <select
                      id="consent-purpose"
                      name="purpose"
                      required
                      value={form.purpose}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      {PURPOSE_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="consent-source" className="text-xs font-medium text-foreground">
                      Data Source <span className="text-destructive">*</span>
                    </label>
                    <select
                      id="consent-source"
                      name="dataSource"
                      required
                      value={form.dataSource}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      {DATA_SOURCE_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Scope Checkboxes */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-foreground">Allowed Scope (Data Modules)</label>
                  <div className="space-y-1.5 border border-border rounded-lg p-3 bg-muted/20">
                    {SCOPE_OPTIONS.map((sc) => (
                      <label key={sc.id} className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.scope.includes(sc.id)}
                          onChange={() => handleScopeToggle(sc.id)}
                          className="rounded border-border text-primary focus:ring-primary"
                        />
                        <span>{sc.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="consent-expiry" className="text-xs font-medium text-foreground">
                    Expiration Date (Optional)
                  </label>
                  <input
                    id="consent-expiry"
                    name="expiresAt"
                    type="date"
                    value={form.expiresAt}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>
              </CardContent>

              <CardFooter className="flex justify-end gap-3 border-t border-border pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsGranting(false)} disabled={isSaving}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-2" />Granting...</>
                  ) : (
                    <><ShieldCheck className="h-4 w-4 mr-2" />Grant Consent</>
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}
      </div>
    </div>
  )
}

export default Consents
