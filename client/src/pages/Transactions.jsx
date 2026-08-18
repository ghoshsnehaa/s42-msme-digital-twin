// ─────────────────────────────────────────────────────────────
//  src/pages/Transactions.jsx
//  Transaction Log & Manual Expense/Income Entry Page for MSMEs.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  IndianRupee,
  Receipt,
  Tag,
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
  listTransactionsApi,
  createTransactionApi,
} from '../services/transaction.service'

const inputClass =
  'w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all'

const CATEGORY_OPTIONS = [
  // Outflows
  { value: 'SALARY_WAGES', label: 'Salary & Wages', direction: 'OUTFLOW' },
  { value: 'RENT_LEASE', label: 'Rent & Lease', direction: 'OUTFLOW' },
  { value: 'UTILITIES', label: 'Utilities (Electricity/Water)', direction: 'OUTFLOW' },
  { value: 'RAW_MATERIAL', label: 'Raw Material Procurement', direction: 'OUTFLOW' },
  { value: 'LOGISTICS', label: 'Logistics & Transportation', direction: 'OUTFLOW' },
  { value: 'LOAN_REPAYMENT', label: 'Loan Repayment / EMI', direction: 'OUTFLOW' },
  { value: 'TAX_PAYMENT', label: 'Tax Payment (GST/TDS)', direction: 'OUTFLOW' },
  { value: 'INSURANCE', label: 'Insurance Premium', direction: 'OUTFLOW' },
  { value: 'MARKETING', label: 'Marketing & Advertising', direction: 'OUTFLOW' },
  { value: 'PROFESSIONAL_FEES', label: 'Professional & Audit Fees', direction: 'OUTFLOW' },
  { value: 'ADVANCE_PAID', label: 'Supplier Advance', direction: 'OUTFLOW' },
  { value: 'OTHER_EXPENSE', label: 'Other Expense', direction: 'OUTFLOW' },
  // Inflows
  { value: 'LOAN_DISBURSEMENT', label: 'Loan Disbursement', direction: 'INFLOW' },
  { value: 'INVESTMENT_INCOME', label: 'Investment Income', direction: 'INFLOW' },
  { value: 'ADVANCE_RECEIVED', label: 'Customer Advance', direction: 'INFLOW' },
  { value: 'GRANT_SUBSIDY', label: 'Grant / Subsidy', direction: 'INFLOW' },
  { value: 'OTHER_INCOME', label: 'Other Income', direction: 'INFLOW' },
]

/** Convert paise to rupees string */
const paiseToRupees = (paise) => {
  const val = Number(paise || 0)
  return (val / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Convert rupees string to paise integer */
const rupeesToPaise = (rupees) => {
  const cleaned = String(rupees).replace(/,/g, '')
  const num = parseFloat(cleaned)
  if (isNaN(num)) return 0
  return Math.round(num * 100)
}

const EMPTY_FORM = {
  direction: 'OUTFLOW',
  category: 'SALARY_WAGES',
  amountRupees: '',
  transactionDate: '',
  description: '',
  reference: '',
}

export function Transactions() {
  const [businessId, setBusinessId] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [isCreating, setIsCreating] = useState(false)
  const [selectedFilter, setSelectedFilter] = useState('ALL') // ALL, INFLOW, OUTFLOW

  const [isFetching, setIsFetching] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [form, setForm] = useState({ ...EMPTY_FORM })

  useEffect(() => {
    ;(async () => {
      try {
        const bizData = await listBusinessesApi()
        if (bizData.businesses && bizData.businesses.length > 0) {
          const biz = bizData.businesses[0]
          setBusinessId(biz.id)
          await loadTransactions(biz.id)
        }
      } catch (err) {
        setError(err.message || 'Failed to load business')
      } finally {
        setIsFetching(false)
      }
    })()
  }, [])

  const loadTransactions = async (bizId) => {
    const data = await listTransactionsApi(bizId)
    setTransactions(data.transactions || [])
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => {
      const updated = { ...prev, [name]: value }
      // If direction changes, update category to first valid option
      if (name === 'direction') {
        const available = CATEGORY_OPTIONS.filter((c) => c.direction === value)
        if (available.length > 0) {
          updated.category = available[0].value
        }
      }
      return updated
    })
  }

  const openCreate = () => {
    setIsCreating(true)
    const today = new Date().toISOString().split('T')[0]
    setForm({ ...EMPTY_FORM, transactionDate: today })
    setError(null)
    setSuccess(null)
  }

  const closePanel = () => {
    setIsCreating(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)
    setSuccess(null)

    const payload = {
      businessId,
      direction: form.direction,
      category: form.category,
      amountPaise: rupeesToPaise(form.amountRupees),
      transactionDate: form.transactionDate,
      description: form.description.trim() || undefined,
      reference: form.reference.trim() || undefined,
    }

    try {
      const res = await createTransactionApi(payload)
      setTransactions((prev) => [res.transaction, ...prev])
      setIsCreating(false)
      setSuccess('Transaction recorded successfully!')
    } catch (err) {
      setError(err.message || 'Failed to record transaction')
    } finally {
      setIsSaving(false)
    }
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
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Transactions</h1>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-sm text-muted-foreground">
          Please create a Business Profile first before viewing transactions.
        </div>
      </div>
    )
  }

  const filteredTransactions = transactions.filter((t) => {
    if (selectedFilter === 'INFLOW') return t.direction === 'INFLOW'
    if (selectedFilter === 'OUTFLOW') return t.direction === 'OUTFLOW'
    return true
  })

  const totalInflow = transactions
    .filter((t) => t.direction === 'INFLOW')
    .reduce((sum, t) => sum + Number(t.amountPaise), 0)

  const totalOutflow = transactions
    .filter((t) => t.direction === 'OUTFLOW')
    .reduce((sum, t) => sum + Number(t.amountPaise), 0)

  return (
    <div className="flex flex-col gap-6 p-8 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Receipt className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Transactions</h1>
          <span className="ml-2 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {transactions.length}
          </span>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1.5" />
          Record Transaction
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Total Inflow</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-emerald-600 flex items-center gap-0.5">
            <IndianRupee className="h-4 w-4" />
            {paiseToRupees(totalInflow)}
          </p>
        </div>
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Total Outflow</span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-xl font-bold text-rose-600 flex items-center gap-0.5">
            <IndianRupee className="h-4 w-4" />
            {paiseToRupees(totalOutflow)}
          </p>
        </div>
        <div className="rounded-xl border border-border p-4 bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Net Cash Flow</span>
            <Tag className="h-4 w-4 text-primary" />
          </div>
          <p className={`text-xl font-bold flex items-center gap-0.5 ${totalInflow - totalOutflow >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            <IndianRupee className="h-4 w-4" />
            {paiseToRupees(totalInflow - totalOutflow)}
          </p>
        </div>
      </div>

      {/* Status Messages */}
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

      <div className="flex gap-6">
        {/* Transaction Log */}
        <div className={`flex-1 space-y-3 ${isCreating ? 'max-w-md' : ''}`}>
          {/* Filters */}
          <div className="flex items-center gap-2 pb-2">
            <span className="text-xs font-medium text-muted-foreground">Filter:</span>
            {['ALL', 'INFLOW', 'OUTFLOW'].map((f) => (
              <button
                key={f}
                onClick={() => setSelectedFilter(f)}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  selectedFilter === f ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="rounded-xl border border-border p-12 text-center">
              <Receipt className="h-8 w-8 text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="text-sm text-muted-foreground">No transactions recorded yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Record an expense or payment to populate your cash-flow log.
              </p>
            </div>
          ) : (
            filteredTransactions.map((t) => {
              const isInflow = t.direction === 'INFLOW'
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3 transition-all hover:border-primary/40 bg-card"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg shrink-0 ${isInflow ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
                      {isInflow ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {t.description || t.category.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                          {t.category}
                        </span>
                        {t.source === 'payment_auto' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 font-medium">
                            Auto (Payment)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t.transactionDate ? new Date(t.transactionDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                        {t.reference ? ` · Ref: ${t.reference}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className={`text-sm font-bold ${isInflow ? 'text-emerald-600' : 'text-foreground'}`}>
                      {isInflow ? '+' : '-'}₹{paiseToRupees(t.amountPaise)}
                    </p>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Create Transaction Form Panel */}
        {isCreating && (
          <Card className="flex-1 max-w-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-lg">Record Transaction</CardTitle>
                <CardDescription>Record a standalone expense or inflow (salary, rent, tax, etc.)</CardDescription>
              </div>
              <button onClick={closePanel} className="p-1 rounded hover:bg-muted transition-colors">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </CardHeader>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="tx-dir" className="text-xs font-medium text-foreground">
                      Flow Direction <span className="text-destructive">*</span>
                    </label>
                    <select id="tx-dir" name="direction" required value={form.direction} onChange={handleChange} className={inputClass}>
                      <option value="OUTFLOW">OUTFLOW (Expense/Payment)</option>
                      <option value="INFLOW">INFLOW (Receipt/Income)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="tx-cat" className="text-xs font-medium text-foreground">
                      Category <span className="text-destructive">*</span>
                    </label>
                    <select id="tx-cat" name="category" required value={form.category} onChange={handleChange} className={inputClass}>
                      {CATEGORY_OPTIONS.filter((c) => c.direction === form.direction).map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="tx-amt" className="text-xs font-medium text-foreground">
                      Amount (₹) <span className="text-destructive">*</span>
                    </label>
                    <input id="tx-amt" name="amountRupees" type="number" step="0.01" min="0.01" required value={form.amountRupees} onChange={handleChange} className={inputClass} placeholder="5000.00" />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="tx-date" className="text-xs font-medium text-foreground">
                      Transaction Date <span className="text-destructive">*</span>
                    </label>
                    <input id="tx-date" name="transactionDate" type="date" required value={form.transactionDate} onChange={handleChange} className={inputClass} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-desc" className="text-xs font-medium text-foreground">Description</label>
                  <input id="tx-desc" name="description" type="text" value={form.description} onChange={handleChange} className={inputClass} placeholder="e.g. May Staff Salary / Office Rent" />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-ref" className="text-xs font-medium text-foreground">Reference / UTR #</label>
                  <input id="tx-ref" name="reference" type="text" value={form.reference} onChange={handleChange} className={inputClass} placeholder="UTR987654321" />
                </div>
              </CardContent>

              <CardFooter className="flex justify-end gap-3 border-t border-border pt-4">
                <Button type="button" variant="ghost" onClick={closePanel} disabled={isSaving}>Cancel</Button>
                <Button type="submit" disabled={isSaving || !form.amountRupees}>
                  {isSaving ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</>
                  ) : (
                    <><Save className="h-4 w-4 mr-2" />Record Transaction</>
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

export default Transactions
