// ─────────────────────────────────────────────────────────────
//  src/pages/Invoices.jsx
//  Invoice Management & Payment Recording Page for MSMEs.
//
//  PAISE ↔ RUPEE DISPLAY:
//  Backend returns/accepts monetary values in integer paise.
//  This page converts paise → rupees for display and
//  rupees → paise before sending to the API.
//  No floating-point arithmetic is used on financial totals.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  FileText,
  Plus,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  IndianRupee,
  CreditCard,
  History,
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
import { listCustomersApi } from '../services/customer.service'
import {
  listInvoicesApi,
  createInvoiceApi,
  updateInvoiceApi,
} from '../services/invoice.service'
import {
  listPaymentsApi,
  createPaymentApi,
} from '../services/payment.service'

const inputClass =
  'w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all'

const INVOICE_TYPES = [
  { value: 'RECEIVABLE', label: 'Receivable' },
  { value: 'PAYABLE', label: 'Payable' },
]

const INVOICE_STATUSES = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ISSUED', label: 'Issued' },
  { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
  { value: 'PAID', label: 'Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'DISPUTED', label: 'Disputed' },
  { value: 'WRITTEN_OFF', label: 'Written Off' },
]

const PAYMENT_METHODS = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'UPI', label: 'UPI' },
  { value: 'NEFT', label: 'NEFT' },
  { value: 'RTGS', label: 'RTGS' },
  { value: 'IMPS', label: 'IMPS' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'CASH', label: 'Cash' },
  { value: 'CREDIT_CARD', label: 'Credit Card' },
  { value: 'DEBIT_CARD', label: 'Debit Card' },
  { value: 'DEMAND_DRAFT', label: 'Demand Draft' },
  { value: 'OTHER', label: 'Other' },
]

/** Convert paise (string or number) to rupees string for display */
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

const statusColor = (status) => {
  const map = {
    DRAFT: 'bg-muted text-muted-foreground',
    ISSUED: 'bg-blue-500/10 text-blue-600',
    PARTIALLY_PAID: 'bg-amber-500/10 text-amber-600',
    PAID: 'bg-emerald-500/10 text-emerald-600',
    OVERDUE: 'bg-red-500/10 text-red-600',
    CANCELLED: 'bg-muted text-muted-foreground line-through',
    DISPUTED: 'bg-orange-500/10 text-orange-600',
    WRITTEN_OFF: 'bg-muted text-muted-foreground',
  }
  return map[status] || 'bg-muted text-muted-foreground'
}

const EMPTY_FORM = {
  invoiceNumber: '',
  customerId: '',
  type: 'RECEIVABLE',
  status: 'DRAFT',
  amountRupees: '',
  taxRupees: '',
  paidRupees: '',
  invoiceDate: '',
  dueDate: '',
  description: '',
}

export function Invoices() {
  const [businessId, setBusinessId] = useState(null)
  const [customers, setCustomers] = useState([])
  const [invoices, setInvoices] = useState([])
  const [selected, setSelected] = useState(null)
  const [payments, setPayments] = useState([])
  const [isCreating, setIsCreating] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  // Payment Recording State
  const [isRecordingPayment, setIsRecordingPayment] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    amountRupees: '',
    paymentDate: '',
    paymentMethod: 'BANK_TRANSFER',
    reference: '',
    notes: '',
  })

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
          const [invData, custData] = await Promise.all([
            listInvoicesApi(biz.id),
            listCustomersApi(biz.id),
          ])
          setInvoices(invData.invoices || [])
          setCustomers(custData.customers || [])
        }
      } catch (err) {
        setError(err.message || 'Failed to load data')
      } finally {
        setIsFetching(false)
      }
    })()
  }, [])

  // Load payment history whenever selected invoice changes
  useEffect(() => {
    if (selected && businessId) {
      listPaymentsApi(businessId, selected.id)
        .then((data) => setPayments(data.payments || []))
        .catch(() => setPayments([]))
    } else {
      setPayments([])
    }
  }, [selected, businessId])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handlePaymentChange = (e) => {
    const { name, value } = e.target
    setPaymentForm((prev) => ({ ...prev, [name]: value }))
  }

  const openCreate = () => {
    setSelected(null)
    setIsEditing(false)
    setIsCreating(true)
    setIsRecordingPayment(false)
    const today = new Date().toISOString().split('T')[0]
    const due = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
    setForm({ ...EMPTY_FORM, invoiceDate: today, dueDate: due })
    setError(null)
    setSuccess(null)
  }

  const openEdit = (inv) => {
    setSelected(inv)
    setIsCreating(false)
    setIsEditing(true)
    setIsRecordingPayment(false)
    setForm({
      invoiceNumber: inv.invoiceNumber || '',
      customerId: inv.customerId || '',
      type: inv.type || 'RECEIVABLE',
      status: inv.status || 'DRAFT',
      amountRupees: (Number(inv.amountPaise) / 100).toFixed(2),
      taxRupees: (Number(inv.taxPaise) / 100).toFixed(2),
      paidRupees: (Number(inv.paidPaise) / 100).toFixed(2),
      invoiceDate: inv.invoiceDate ? inv.invoiceDate.split('T')[0] : '',
      dueDate: inv.dueDate ? inv.dueDate.split('T')[0] : '',
      description: inv.description || '',
    })
    setError(null)
    setSuccess(null)
  }

  const openView = (inv) => {
    setSelected(inv)
    setIsCreating(false)
    setIsEditing(false)
    setIsRecordingPayment(false)
    setError(null)
    setSuccess(null)
  }

  const openRecordPayment = () => {
    if (!selected) return
    const totalPaise = Number(selected.amountPaise) + Number(selected.taxPaise)
    const outstandingPaise = totalPaise - Number(selected.paidPaise)
    const outstandingRupees = (outstandingPaise / 100).toFixed(2)
    const today = new Date().toISOString().split('T')[0]

    setPaymentForm({
      amountRupees: outstandingRupees,
      paymentDate: today,
      paymentMethod: 'BANK_TRANSFER',
      reference: '',
      notes: '',
    })
    setIsRecordingPayment(true)
    setError(null)
    setSuccess(null)
  }

  const closePanel = () => {
    setSelected(null)
    setIsCreating(false)
    setIsEditing(false)
    setIsRecordingPayment(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)
    setSuccess(null)

    const payload = {
      invoiceNumber: form.invoiceNumber.trim(),
      customerId: form.customerId || null,
      type: form.type,
      status: form.status,
      amountPaise: rupeesToPaise(form.amountRupees),
      taxPaise: rupeesToPaise(form.taxRupees),
      paidPaise: rupeesToPaise(form.paidRupees),
      invoiceDate: form.invoiceDate,
      dueDate: form.dueDate,
      description: form.description.trim() || undefined,
    }

    try {
      if (isCreating) {
        payload.businessId = businessId
        const res = await createInvoiceApi(payload)
        setInvoices((prev) => [res.invoice, ...prev])
        setSelected(res.invoice)
        setIsCreating(false)
        setSuccess('Invoice created successfully!')
      } else if (isEditing && selected) {
        const res = await updateInvoiceApi(selected.id, payload)
        setInvoices((prev) => prev.map((i) => (i.id === selected.id ? res.invoice : i)))
        setSelected(res.invoice)
        setIsEditing(false)
        setSuccess('Invoice updated successfully!')
      }
    } catch (err) {
      setError(err.message || 'Failed to save invoice')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault()
    if (!selected) return
    setIsSaving(true)
    setError(null)
    setSuccess(null)

    const payload = {
      invoiceId: selected.id,
      amountPaise: rupeesToPaise(paymentForm.amountRupees),
      paymentDate: paymentForm.paymentDate,
      paymentMethod: paymentForm.paymentMethod,
      reference: paymentForm.reference.trim() || undefined,
      notes: paymentForm.notes.trim() || undefined,
    }

    try {
      const res = await createPaymentApi(payload)
      // Update selected invoice in state
      setSelected(res.invoice)
      // Update invoices list
      setInvoices((prev) => prev.map((i) => (i.id === res.invoice.id ? res.invoice : i)))
      // Add payment to list
      setPayments((prev) => [res.payment, ...prev])
      setIsRecordingPayment(false)
      setSuccess(`Payment of ₹${paymentForm.amountRupees} recorded successfully!`)
    } catch (err) {
      setError(err.message || 'Failed to record payment')
    } finally {
      setIsSaving(false)
    }
  }

  const customerName = (inv) => {
    if (inv.customer?.name) return inv.customer.name
    if (inv.customerId) {
      const c = customers.find((cu) => cu.id === inv.customerId)
      return c?.name || '—'
    }
    return '—'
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
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Invoices</h1>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-sm text-muted-foreground">
          Please create a Business Profile first before managing invoices.
        </div>
      </div>
    )
  }

  const showPanel = isCreating || selected

  return (
    <div className="flex flex-col gap-6 p-8 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Invoices</h1>
          <span className="ml-2 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {invoices.length}
          </span>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1.5" />
          New Invoice
        </Button>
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
        {/* Invoice List */}
        <div className={`flex-1 space-y-2 ${showPanel ? 'max-w-md' : ''}`}>
          {invoices.length === 0 && !isCreating ? (
            <div className="rounded-xl border border-border p-12 text-center">
              <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="text-sm text-muted-foreground">No invoices yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Create your first invoice to start tracking receivables and payables.
              </p>
            </div>
          ) : (
            invoices.map((inv) => {
              const outstanding = Number(inv.amountPaise) + Number(inv.taxPaise) - Number(inv.paidPaise)
              return (
                <button
                  key={inv.id}
                  onClick={() => openView(inv)}
                  className={`w-full text-left rounded-lg border p-3 transition-all hover:border-primary/40 cursor-pointer ${
                    selected?.id === inv.id ? 'border-primary/60 bg-primary/5' : 'border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground font-mono">
                          {inv.invoiceNumber}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${statusColor(inv.status)}`}>
                          {inv.status}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${inv.type === 'RECEIVABLE' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-blue-500/10 text-blue-600'}`}>
                          {inv.type === 'RECEIVABLE' ? 'Recv' : 'Pay'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {customerName(inv)} · Due {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-foreground">
                        ₹{paiseToRupees(inv.amountPaise)}
                      </p>
                      {outstanding > 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          Due: ₹{paiseToRupees(outstanding)}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Detail / Form Panel */}
        {showPanel && (
          <Card className="flex-1 max-w-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-lg">
                  {isCreating ? 'New Invoice' : isEditing ? `Edit ${selected?.invoiceNumber}` : selected?.invoiceNumber}
                </CardTitle>
                <CardDescription>
                  {isCreating
                    ? 'Create a receivable or payable invoice'
                    : isEditing
                      ? 'Update invoice details'
                      : `${selected?.type} · ${selected?.status}`}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {selected && !isEditing && !isCreating && !isRecordingPayment && (
                  <>
                    {Number(selected.amountPaise) + Number(selected.taxPaise) - Number(selected.paidPaise) > 0 &&
                      selected.status !== 'CANCELLED' &&
                      selected.status !== 'WRITTEN_OFF' && (
                        <Button size="sm" onClick={openRecordPayment} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                          <CreditCard className="h-4 w-4 mr-1.5" />
                          Record Payment
                        </Button>
                      )}
                    <Button variant="outline" size="sm" onClick={() => openEdit(selected)}>
                      Edit
                    </Button>
                  </>
                )}
                <button onClick={closePanel} className="p-1 rounded hover:bg-muted transition-colors">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            </CardHeader>

            {(isCreating || isEditing) ? (
              <form onSubmit={handleSubmit}>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="inv-num" className="text-xs font-medium text-foreground">
                        Invoice # <span className="text-destructive">*</span>
                      </label>
                      <input id="inv-num" name="invoiceNumber" type="text" required value={form.invoiceNumber} onChange={handleChange} className={inputClass} placeholder="INV-001" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="inv-cust" className="text-xs font-medium text-foreground">Customer</label>
                      <select id="inv-cust" name="customerId" value={form.customerId} onChange={handleChange} className={inputClass}>
                        <option value="">— None —</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="inv-type" className="text-xs font-medium text-foreground">
                        Type <span className="text-destructive">*</span>
                      </label>
                      <select id="inv-type" name="type" required value={form.type} onChange={handleChange} className={inputClass}>
                        {INVOICE_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="inv-status" className="text-xs font-medium text-foreground">Status</label>
                      <select id="inv-status" name="status" value={form.status} onChange={handleChange} className={inputClass}>
                        {INVOICE_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="inv-amt" className="text-xs font-medium text-foreground">
                        Amount (₹) <span className="text-destructive">*</span>
                      </label>
                      <input id="inv-amt" name="amountRupees" type="number" step="0.01" min="0" required value={form.amountRupees} onChange={handleChange} className={inputClass} placeholder="1250.75" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="inv-tax" className="text-xs font-medium text-foreground">Tax (₹)</label>
                      <input id="inv-tax" name="taxRupees" type="number" step="0.01" min="0" value={form.taxRupees} onChange={handleChange} className={inputClass} placeholder="225.14" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="inv-paid" className="text-xs font-medium text-foreground">Paid (₹)</label>
                      <input id="inv-paid" name="paidRupees" type="number" step="0.01" min="0" value={form.paidRupees} onChange={handleChange} className={inputClass} placeholder="0.00" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="inv-date" className="text-xs font-medium text-foreground">
                        Invoice Date <span className="text-destructive">*</span>
                      </label>
                      <input id="inv-date" name="invoiceDate" type="date" required value={form.invoiceDate} onChange={handleChange} className={inputClass} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="inv-due" className="text-xs font-medium text-foreground">
                        Due Date <span className="text-destructive">*</span>
                      </label>
                      <input id="inv-due" name="dueDate" type="date" required value={form.dueDate} onChange={handleChange} className={inputClass} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="inv-desc" className="text-xs font-medium text-foreground">Description</label>
                    <textarea id="inv-desc" name="description" rows={2} value={form.description} onChange={handleChange} className={`${inputClass} resize-none`} placeholder="Invoice details..." />
                  </div>
                </CardContent>

                <CardFooter className="flex justify-end gap-3 border-t border-border pt-4">
                  <Button type="button" variant="ghost" onClick={closePanel} disabled={isSaving}>Cancel</Button>
                  <Button type="submit" disabled={isSaving || !form.invoiceNumber.trim() || !form.amountRupees}>
                    {isSaving ? (
                      <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</>
                    ) : (
                      <><Save className="h-4 w-4 mr-2" />{isCreating ? 'Create Invoice' : 'Save Changes'}</>
                    )}
                  </Button>
                </CardFooter>
              </form>
            ) : isRecordingPayment ? (
              /* Record Payment Form */
              <form onSubmit={handleRecordPaymentSubmit}>
                <CardContent className="space-y-4">
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-foreground">
                    <p className="font-semibold">Record Payment for {selected?.invoiceNumber}</p>
                    <p className="text-muted-foreground mt-0.5">
                      Outstanding: ₹{paiseToRupees(Number(selected.amountPaise) + Number(selected.taxPaise) - Number(selected.paidPaise))}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="pay-amt" className="text-xs font-medium text-foreground">
                        Payment Amount (₹) <span className="text-destructive">*</span>
                      </label>
                      <input id="pay-amt" name="amountRupees" type="number" step="0.01" min="0.01" required value={paymentForm.amountRupees} onChange={handlePaymentChange} className={inputClass} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="pay-date" className="text-xs font-medium text-foreground">
                        Payment Date <span className="text-destructive">*</span>
                      </label>
                      <input id="pay-date" name="paymentDate" type="date" required value={paymentForm.paymentDate} onChange={handlePaymentChange} className={inputClass} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="pay-method" className="text-xs font-medium text-foreground">Payment Method</label>
                      <select id="pay-method" name="paymentMethod" value={paymentForm.paymentMethod} onChange={handlePaymentChange} className={inputClass}>
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="pay-ref" className="text-xs font-medium text-foreground">Reference / UTR #</label>
                      <input id="pay-ref" name="reference" type="text" value={paymentForm.reference} onChange={handlePaymentChange} className={inputClass} placeholder="UTR123456789" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="pay-notes" className="text-xs font-medium text-foreground">Notes</label>
                    <textarea id="pay-notes" name="notes" rows={2} value={paymentForm.notes} onChange={handlePaymentChange} className={`${inputClass} resize-none`} placeholder="Payment notes..." />
                  </div>
                </CardContent>

                <CardFooter className="flex justify-end gap-3 border-t border-border pt-4">
                  <Button type="button" variant="ghost" onClick={() => setIsRecordingPayment(false)} disabled={isSaving}>Cancel</Button>
                  <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isSaving || !paymentForm.amountRupees}>
                    {isSaving ? (
                      <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</>
                    ) : (
                      <><CreditCard className="h-4 w-4 mr-2" />Save Payment</>
                    )}
                  </Button>
                </CardFooter>
              </form>
            ) : selected ? (
              <CardContent className="space-y-4">
                {/* Financial Summary */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Total Value</p>
                    <p className="text-lg font-bold text-foreground flex items-center justify-center gap-0.5">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {paiseToRupees(Number(selected.amountPaise) + Number(selected.taxPaise))}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Total Paid</p>
                    <p className="text-lg font-bold text-emerald-600 flex items-center justify-center gap-0.5">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {paiseToRupees(selected.paidPaise)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Outstanding</p>
                    <p className="text-lg font-bold text-foreground flex items-center justify-center gap-0.5">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {paiseToRupees(Number(selected.amountPaise) + Number(selected.taxPaise) - Number(selected.paidPaise))}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
                  <span className="text-muted-foreground text-xs">Customer</span>
                  <span className="text-xs">{customerName(selected)}</span>

                  <span className="text-muted-foreground text-xs">Type</span>
                  <span className="text-xs font-medium">{selected.type}</span>

                  <span className="text-muted-foreground text-xs">Status</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded font-medium inline-block w-fit ${statusColor(selected.status)}`}>
                    {selected.status}
                  </span>

                  <span className="text-muted-foreground text-xs">Invoice Date</span>
                  <span className="text-xs">
                    {selected.invoiceDate ? new Date(selected.invoiceDate).toLocaleDateString('en-IN') : '—'}
                  </span>

                  <span className="text-muted-foreground text-xs">Due Date</span>
                  <span className="text-xs">
                    {selected.dueDate ? new Date(selected.dueDate).toLocaleDateString('en-IN') : '—'}
                  </span>

                  {selected.description && (
                    <>
                      <span className="text-muted-foreground text-xs">Description</span>
                      <span className="text-xs">{selected.description}</span>
                    </>
                  )}
                </div>

                {/* Payment History Section */}
                <div className="border-t border-border pt-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <History className="h-3.5 w-3.5" />
                    <span>Payment History ({payments.length})</span>
                  </div>

                  {payments.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic py-2">No payments recorded for this invoice yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {payments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-lg border border-border p-2.5 text-xs">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground">₹{paiseToRupees(p.amountPaise)}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted font-medium text-muted-foreground">{p.paymentMethod}</span>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString('en-IN') : '—'} {p.reference ? `· Ref: ${p.reference}` : ''}
                            </p>
                          </div>
                          {p.notes && <p className="text-[10px] text-muted-foreground truncate max-w-[150px]">{p.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            ) : null}
          </Card>
        )}
      </div>
    </div>
  )
}

export default Invoices
