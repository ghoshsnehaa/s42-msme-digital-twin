// ─────────────────────────────────────────────────────────────
//  src/pages/Business.jsx
//  MSME Business Profile & Onboarding Page.
//  The foundational aggregate root for the Cash-Flow Digital Twin.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import {
  Building2,
  MapPin,
  Globe,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Info,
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
import {
  listBusinessesApi,
  createBusinessApi,
  updateBusinessApi,
} from '../services/business.service'

const SECTORS = [
  { value: 'MANUFACTURING', label: 'Manufacturing' },
  { value: 'TRADING',       label: 'Trading' },
  { value: 'SERVICES',      label: 'Services' },
  { value: 'AGRICULTURE',   label: 'Agriculture' },
  { value: 'CONSTRUCTION',  label: 'Construction' },
  { value: 'RETAIL',        label: 'Retail' },
  { value: 'HOSPITALITY',   label: 'Hospitality' },
  { value: 'HEALTHCARE',    label: 'Healthcare' },
  { value: 'EDUCATION',     label: 'Education' },
  { value: 'TECHNOLOGY',    label: 'Technology' },
  { value: 'OTHER',         label: 'Other' },
]

export function Business() {
  const [selectedBiz, setSelectedBiz] = useState(null)

  const [isFetching, setIsFetching] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    sector: 'MANUFACTURING',
    gstin: '',
    pan: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    website: '',
    description: '',
  })

  // Fetch user businesses on mount
  useEffect(() => {
    fetchBusinesses()
  }, [])

  const fetchBusinesses = async () => {
    setIsFetching(true)
    setError(null)
    try {
      const data = await listBusinessesApi()
      if (data.businesses && data.businesses.length > 0) {
        const primary = data.businesses[0]
        setSelectedBiz(primary)
        populateForm(primary)
        setIsEditing(false)
      } else {
        setIsEditing(true) // Open onboarding creation form
      }
    } catch (err) {
      setError(err.message || 'Failed to load business profile')
    } finally {
      setIsFetching(false)
    }
  }

  const populateForm = (biz) => {
    setFormData({
      name: biz.name || '',
      sector: biz.sector || 'OTHER',
      gstin: biz.gstin || '',
      pan: biz.pan || '',
      addressLine1: biz.addressLine1 || '',
      addressLine2: biz.addressLine2 || '',
      city: biz.city || '',
      state: biz.state || '',
      pincode: biz.pincode || '',
      website: biz.website || '',
      description: biz.description || '',
    })
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)
    setSuccess(null)

    const payload = {
      name: formData.name.trim(),
      sector: formData.sector,
      gstin: formData.gstin.trim() || undefined,
      pan: formData.pan.trim() || undefined,
      addressLine1: formData.addressLine1.trim() || undefined,
      addressLine2: formData.addressLine2.trim() || undefined,
      city: formData.city.trim() || undefined,
      state: formData.state.trim() || undefined,
      pincode: formData.pincode.trim() || undefined,
      website: formData.website.trim() || undefined,
      description: formData.description.trim() || undefined,
    }

    try {
      if (selectedBiz) {
        // Update existing business via PATCH
        const res = await updateBusinessApi(selectedBiz.id, payload)
        setSelectedBiz(res.business)
        populateForm(res.business)
        setSuccess('Business profile updated successfully!')
        setIsEditing(false)
      } else {
        // Create new business via POST
        const res = await createBusinessApi(payload)
        setSelectedBiz(res.business)
        populateForm(res.business)
        setSuccess('Business profile created successfully!')
        setIsEditing(false)
      }
    } catch (err) {
      setError(err.message || 'Failed to save business profile')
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

  return (
    <div className="flex flex-col gap-6 p-8 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Business Profile
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Configure your MSME entity details. Your business profile is the foundation for your Cash-Flow Digital Twin.
        </p>
      </div>

      {/* Information Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs text-primary">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Digital Twin Onboarding</p>
          <p className="mt-0.5 text-muted-foreground">
            Establishing your business profile enables normalized customer relationships, invoice tracking, concentration risk monitoring, and deterministic cash-flow projections.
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

      {/* Main Profile Form Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="text-lg">
              {selectedBiz ? selectedBiz.name : 'Create MSME Business Profile'}
            </CardTitle>
            <CardDescription>
              {selectedBiz
                ? `GSTIN: ${selectedBiz.gstin || 'Not provided'} • PAN: ${selectedBiz.pan || 'Not provided'}`
                : 'Enter your business registration and operational details'}
            </CardDescription>
          </div>
          {selectedBiz && !isEditing && (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              Edit Profile
            </Button>
          )}
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-6">
            {/* Section 1: Identity */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Business Identity
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Business Name */}
                <div className="space-y-1.5">
                  <label htmlFor="name" className="text-xs font-medium text-foreground">
                    Business Legal Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    disabled={!isEditing}
                    placeholder="e.g. Apex Manufacturing Pvt Ltd"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                {/* Sector */}
                <div className="space-y-1.5">
                  <label htmlFor="sector" className="text-xs font-medium text-foreground">
                    Industry Sector <span className="text-destructive">*</span>
                  </label>
                  <select
                    id="sector"
                    name="sector"
                    disabled={!isEditing}
                    value={formData.sector}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  >
                    {SECTORS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* GSTIN */}
                <div className="space-y-1.5">
                  <label htmlFor="gstin" className="text-xs font-medium text-foreground">
                    GSTIN <span className="text-muted-foreground font-normal">(15 digits)</span>
                  </label>
                  <input
                    id="gstin"
                    name="gstin"
                    type="text"
                    disabled={!isEditing}
                    placeholder="27AAAAA0000A1Z5"
                    value={formData.gstin}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                {/* PAN */}
                <div className="space-y-1.5">
                  <label htmlFor="pan" className="text-xs font-medium text-foreground">
                    PAN <span className="text-muted-foreground font-normal">(10 digits)</span>
                  </label>
                  <input
                    id="pan"
                    name="pan"
                    type="text"
                    disabled={!isEditing}
                    placeholder="AAAAA0000A"
                    value={formData.pan}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Location */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Location & Address
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="addressLine1" className="text-xs font-medium text-foreground">
                    Address Line 1
                  </label>
                  <input
                    id="addressLine1"
                    name="addressLine1"
                    type="text"
                    disabled={!isEditing}
                    placeholder="Plot / Flat / Street name"
                    value={formData.addressLine1}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="addressLine2" className="text-xs font-medium text-foreground">
                    Address Line 2
                  </label>
                  <input
                    id="addressLine2"
                    name="addressLine2"
                    type="text"
                    disabled={!isEditing}
                    placeholder="Industrial Estate / Landmark"
                    value={formData.addressLine2}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="city" className="text-xs font-medium text-foreground">
                    City
                  </label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    disabled={!isEditing}
                    placeholder="Pune"
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="state" className="text-xs font-medium text-foreground">
                    State
                  </label>
                  <input
                    id="state"
                    name="state"
                    type="text"
                    disabled={!isEditing}
                    placeholder="Maharashtra"
                    value={formData.state}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pincode" className="text-xs font-medium text-foreground">
                    Pincode
                  </label>
                  <input
                    id="pincode"
                    name="pincode"
                    type="text"
                    disabled={!isEditing}
                    placeholder="411018"
                    value={formData.pincode}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Web & Description */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Online Presence & Description
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="website" className="text-xs font-medium text-foreground">
                    Website URL
                  </label>
                  <input
                    id="website"
                    name="website"
                    type="text"
                    disabled={!isEditing}
                    placeholder="https://apex-msme.co.in"
                    value={formData.website}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="description" className="text-xs font-medium text-foreground">
                    Business Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows={3}
                    disabled={!isEditing}
                    placeholder="Brief description of products, services, or manufacturing activities..."
                    value={formData.description}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 transition-all resize-none"
                  />
                </div>
              </div>
            </div>
          </CardContent>

          {isEditing && (
            <CardFooter className="flex justify-end gap-3 border-t border-border pt-4">
              {selectedBiz && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    populateForm(selectedBiz)
                    setIsEditing(false)
                  }}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
              )}
              <Button type="submit" disabled={isSaving || !formData.name}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {selectedBiz ? 'Save Profile Changes' : 'Create Business Profile'}
                  </>
                )}
              </Button>
            </CardFooter>
          )}
        </form>
      </Card>
    </div>
  )
}

export default Business
