// ─────────────────────────────────────────────────────────────
//  src/pages/Register.jsx
//  Registration page for MSME owners.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TrendingUp, AlertCircle, CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'

export function Register() {
  const navigate = useNavigate()
  const { register, isLoading, error, clearError, token } = useAuthStore()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Redirect if already authenticated
  useEffect(() => {
    if (token) {
      navigate('/', { replace: true })
    }
  }, [token, navigate])

  // Clear errors on mount
  useEffect(() => {
    clearError()
  }, [clearError])

  // Real-time password requirement checks (matches backend Zod policy)
  const passwordChecks = {
    length: password.length >= 8 && password.length <= 128,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }

  const isPasswordValid = Object.values(passwordChecks).every(Boolean)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name || !email || !password || !isPasswordValid) return

    const success = await register({
      name,
      email,
      phone: phone.trim() || undefined,
      password,
    })

    if (success) {
      setSuccessMessage('Account created successfully! Redirecting to sign in...')
      setTimeout(() => {
        navigate('/login', { state: { email }, replace: true })
      }, 1500)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Branding Header */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
            <TrendingUp className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">S42 Digital Twin</h1>
          <p className="text-xs text-muted-foreground">
            Consent-Based MSME Cash-Flow & Working-Capital Platform
          </p>
        </div>

        {/* Card Form */}
        <Card>
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-xl">Register your MSME account</CardTitle>
            <CardDescription>
              Create an owner account to start tracking cash flow and invoice risk
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {/* Success Banner */}
              {successMessage && (
                <div className="flex items-start gap-2.5 rounded-lg border border-accent/40 bg-accent/10 p-3 text-xs text-accent">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Error Banner */}
              {error && (
                <div className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Full Name */}
              <div className="space-y-1.5">
                <label htmlFor="name" className="text-xs font-medium text-foreground">
                  Full Name <span className="text-destructive">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  placeholder="Ramesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-xs font-medium text-foreground">
                  Email Address <span className="text-destructive">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck="false"
                  placeholder="ramesh@msme-enterprise.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Phone (Optional) */}
              <div className="space-y-1.5">
                <label htmlFor="phone" className="text-xs font-medium text-foreground">
                  Phone Number <span className="text-muted-foreground font-normal">(Optional)</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label htmlFor="password" className="text-xs font-medium text-foreground">
                  Password <span className="text-destructive">*</span>
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck="false"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Password Policy Checklist */}
              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5 text-xs">
                <p className="font-medium text-muted-foreground mb-1">Password must contain:</p>
                <RequirementItem isValid={passwordChecks.length} text="8 to 128 characters" />
                <RequirementItem isValid={passwordChecks.uppercase} text="At least one uppercase letter (A-Z)" />
                <RequirementItem isValid={passwordChecks.lowercase} text="At least one lowercase letter (a-z)" />
                <RequirementItem isValid={passwordChecks.number} text="At least one number (0-9)" />
                <RequirementItem isValid={passwordChecks.special} text="At least one special character (!@#$%...)" />
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4">
              <Button
                type="submit"
                disabled={isLoading || !name || !email || !isPasswordValid}
                className="w-full font-medium"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Registering...
                  </>
                ) : (
                  'Create Account'
                )}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Already registered?{' '}
                <Link to="/login" className="font-medium text-primary hover:underline">
                  Sign in instead
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  )
}

function RequirementItem({ isValid, text }) {
  return (
    <div className="flex items-center gap-2">
      {isValid ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0" />
      ) : (
        <XCircle className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
      )}
      <span className={isValid ? 'text-foreground font-medium' : 'text-muted-foreground'}>
        {text}
      </span>
    </div>
  )
}

export default Register
