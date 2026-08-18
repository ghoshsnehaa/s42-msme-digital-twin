// ─────────────────────────────────────────────────────────────
//  src/pages/Customers.jsx
//  Customer Management Page for MSME businesses.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  Users,
  UserPlus,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  ChevronRight,
  Phone,
  Mail,
  Building2,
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
  listCustomersApi,
  createCustomerApi,
  updateCustomerApi,
} from '../services/customer.service'

const inputClass =
  'w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all'

const EMPTY_FORM = {
  name: '',
  gstin: '',
  pan: '',
  industry: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  paymentTermsDays: '30',
  isActive: true,
}

export function Customers() {
  const [businessId, setBusinessId] = useState(null)
  const [customers, setCustomers] = useState([])
  const [selected, setSelected] = useState(null) // customer being viewed/edited
  const [isCreating, setIsCreating] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  const [isFetching, setIsFetching] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [form, setForm] = useState({ ...EMPTY_FORM })

  // On mount: get the user's primary business, then load its customers
  useEffect(() => {
    ;(async () => {
      try {
        const bizData = await listBusinessesApi()
        if (bizData.businesses && bizData.businesses.length > 0) {
          const biz = bizData.businesses[0]
          setBusinessId(biz.id)
          await loadCustomers(biz.id)
        }
      } catch (err) {
        setError(err.message || 'Failed to load business')
      } finally {
        setIsFetching(false)
      }
    })()
  }, [])

  const loadCustomers = async (bizId) => {
    const data = await listCustomersApi(bizId)
    setCustomers(data.customers || [])
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const openCreate = () => {
    setSelected(null)
    setIsEditing(false)
    setIsCreating(true)
    setForm({ ...EMPTY_FORM })
    setError(null)
    setSuccess(null)
  }

  const openEdit = (cust) => {
    setSelected(cust)
    setIsCreating(false)
    setIsEditing(true)
    setForm({
      name: cust.name || '',
      gstin: cust.gstin || '',
      pan: cust.pan || '',
      industry: cust.industry || '',
      contactName: cust.contactName || '',
      contactEmail: cust.contactEmail || '',
      contactPhone: cust.contactPhone || '',
      paymentTermsDays: String(cust.paymentTermsDays ?? 30),
      isActive: cust.isActive !== false,
    })
    setError(null)
    setSuccess(null)
  }

  const openView = (cust) => {
    setSelected(cust)
    setIsCreating(false)
    setIsEditing(false)
    setError(null)
    setSuccess(null)
  }

  const closePanel = () => {
    setSelected(null)
    setIsCreating(false)
    setIsEditing(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)
    setSuccess(null)

    const payload = {
      name: form.name.trim(),
      gstin: form.gstin.trim() || undefined,
      pan: form.pan.trim() || undefined,
      industry: form.industry.trim() || undefined,
      contactName: form.contactName.trim() || undefined,
      contactEmail: form.contactEmail.trim() || undefined,
      contactPhone: form.contactPhone.trim() || undefined,
      paymentTermsDays: parseInt(form.paymentTermsDays, 10) || 30,
      isActive: form.isActive,
    }

    try {
      if (isCreating) {
        payload.businessId = businessId
        const res = await createCustomerApi(payload)
        setCustomers((prev) => [res.customer, ...prev])
        setSelected(res.customer)
        setIsCreating(false)
        setSuccess('Customer created successfully!')
      } else if (isEditing && selected) {
        const res = await updateCustomerApi(selected.id, payload)
        setCustomers((prev) => prev.map((c) => (c.id === selected.id ? res.customer : c)))
        setSelected(res.customer)
        setIsEditing(false)
        setSuccess('Customer updated successfully!')
      }
    } catch (err) {
      setError(err.message || 'Failed to save customer')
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
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Customers</h1>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-sm text-muted-foreground">
          Please create a Business Profile first before managing customers.
        </div>
      </div>
    )
  }

  const showPanel = isCreating || selected

  return (
    <div className="flex flex-col gap-6 p-8 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Customers</h1>
          <span className="ml-2 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {customers.length}
          </span>
        </div>
        <Button size="sm" onClick={openCreate}>
          <UserPlus className="h-4 w-4 mr-1.5" />
          Add Customer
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
        {/* Customer List */}
        <div className={`flex-1 space-y-2 ${showPanel ? 'max-w-sm' : ''}`}>
          {customers.length === 0 && !isCreating ? (
            <div className="rounded-xl border border-border p-12 text-center">
              <Users className="h-8 w-8 text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="text-sm text-muted-foreground">No customers yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Add your first customer to start tracking invoices and receivables.
              </p>
            </div>
          ) : (
            customers.map((c) => (
              <button
                key={c.id}
                onClick={() => openView(c)}
                className={`w-full text-left rounded-lg border p-3 transition-all hover:border-primary/40 cursor-pointer ${
                  selected?.id === c.id
                    ? 'border-primary/60 bg-primary/5'
                    : 'border-border'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{c.name}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      {c.gstin && (
                        <span className="text-[10px] text-muted-foreground font-mono">
                          GSTIN: {c.gstin}
                        </span>
                      )}
                      {c.contactEmail && (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Mail className="h-2.5 w-2.5" />
                          {c.contactEmail}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!c.isActive && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-medium">
                        Inactive
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Detail / Form Panel */}
        {showPanel && (
          <Card className="flex-1 max-w-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-lg">
                  {isCreating
                    ? 'New Customer'
                    : isEditing
                      ? 'Edit Customer'
                      : selected?.name}
                </CardTitle>
                <CardDescription>
                  {isCreating
                    ? 'Add a new customer or vendor to your business'
                    : isEditing
                      ? 'Update customer details'
                      : `Payment terms: ${selected?.paymentTermsDays ?? 30} days`}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {selected && !isEditing && !isCreating && (
                  <Button variant="outline" size="sm" onClick={() => openEdit(selected)}>
                    Edit
                  </Button>
                )}
                <button onClick={closePanel} className="p-1 rounded hover:bg-muted transition-colors">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            </CardHeader>

            {(isCreating || isEditing) ? (
              <form onSubmit={handleSubmit}>
                <CardContent className="space-y-4">
                  {/* Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="cust-name" className="text-xs font-medium text-foreground">
                      Customer Name <span className="text-destructive">*</span>
                    </label>
                    <input id="cust-name" name="name" type="text" required value={form.name} onChange={handleChange} className={inputClass} placeholder="e.g. Acme Corp" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="cust-gstin" className="text-xs font-medium text-foreground">GSTIN</label>
                      <input id="cust-gstin" name="gstin" type="text" value={form.gstin} onChange={handleChange} className={inputClass} placeholder="27AAAAA0001A1Z5" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="cust-pan" className="text-xs font-medium text-foreground">PAN</label>
                      <input id="cust-pan" name="pan" type="text" value={form.pan} onChange={handleChange} className={inputClass} placeholder="AAAAA0000A" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cust-industry" className="text-xs font-medium text-foreground">Industry</label>
                    <input id="cust-industry" name="industry" type="text" value={form.industry} onChange={handleChange} className={inputClass} placeholder="Manufacturing" />
                  </div>

                  {/* Contact */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="cust-contactName" className="text-xs font-medium text-foreground">Contact Name</label>
                      <input id="cust-contactName" name="contactName" type="text" value={form.contactName} onChange={handleChange} className={inputClass} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="cust-contactEmail" className="text-xs font-medium text-foreground">Email</label>
                      <input id="cust-contactEmail" name="contactEmail" type="email" value={form.contactEmail} onChange={handleChange} className={inputClass} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="cust-contactPhone" className="text-xs font-medium text-foreground">Phone</label>
                      <input id="cust-contactPhone" name="contactPhone" type="text" value={form.contactPhone} onChange={handleChange} className={inputClass} />
                    </div>
                  </div>

                  {/* Terms */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="cust-terms" className="text-xs font-medium text-foreground">Payment Terms (days)</label>
                      <input id="cust-terms" name="paymentTermsDays" type="number" min="0" max="365" value={form.paymentTermsDays} onChange={handleChange} className={inputClass} />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} className="rounded" />
                        <span className="text-xs text-foreground">Active</span>
                      </label>
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="flex justify-end gap-3 border-t border-border pt-4">
                  <Button type="button" variant="ghost" onClick={closePanel} disabled={isSaving}>Cancel</Button>
                  <Button type="submit" disabled={isSaving || !form.name.trim()}>
                    {isSaving ? (
                      <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving...</>
                    ) : (
                      <><Save className="h-4 w-4 mr-2" />{isCreating ? 'Create Customer' : 'Save Changes'}</>
                    )}
                  </Button>
                </CardFooter>
              </form>
            ) : selected ? (
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
                  {selected.gstin && (
                    <>
                      <span className="text-muted-foreground text-xs">GSTIN</span>
                      <span className="font-mono text-xs">{selected.gstin}</span>
                    </>
                  )}
                  {selected.pan && (
                    <>
                      <span className="text-muted-foreground text-xs">PAN</span>
                      <span className="font-mono text-xs">{selected.pan}</span>
                    </>
                  )}
                  {selected.industry && (
                    <>
                      <span className="text-muted-foreground text-xs">Industry</span>
                      <span className="text-xs">{selected.industry}</span>
                    </>
                  )}
                  <span className="text-muted-foreground text-xs">Payment Terms</span>
                  <span className="text-xs">{selected.paymentTermsDays} days</span>

                  <span className="text-muted-foreground text-xs">Status</span>
                  <span className={`text-xs font-medium ${selected.isActive ? 'text-accent' : 'text-destructive'}`}>
                    {selected.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {(selected.contactName || selected.contactEmail || selected.contactPhone) && (
                  <div className="border-t border-border pt-3 space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Contact</p>
                    {selected.contactName && (
                      <div className="flex items-center gap-1.5 text-xs text-foreground">
                        <Building2 className="h-3 w-3 text-muted-foreground" />
                        {selected.contactName}
                      </div>
                    )}
                    {selected.contactEmail && (
                      <div className="flex items-center gap-1.5 text-xs text-foreground">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        {selected.contactEmail}
                      </div>
                    )}
                    {selected.contactPhone && (
                      <div className="flex items-center gap-1.5 text-xs text-foreground">
                        <Phone className="h-3 w-3 text-muted-foreground" />
                        {selected.contactPhone}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            ) : null}
          </Card>
        )}
      </div>
    </div>
  )
}

export default Customers
