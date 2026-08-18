import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Outlet, Navigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Building2,
  Users,
  Receipt,
  LogOut,
  User as UserIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from './store/useAuthStore'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { Business } from './pages/Business'
import { Customers } from './pages/Customers'
import { Invoices } from './pages/Invoices'
import { Transactions } from './pages/Transactions'
import { CashFlow } from './pages/CashFlow'
import { RiskAnalysis } from './pages/RiskAnalysis'
import { Consents } from './pages/Consents'
import { LenderView } from './pages/LenderView'

const DashboardPage = () => (
  <div className="flex flex-col gap-6 p-8 max-w-5xl">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Dashboard</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Overview of your MSME cash-flow digital twin, invoice risk, and working-capital health.
      </p>
    </div>

    {/* Onboarding Callout Card */}
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold text-foreground">
            Complete Your MSME Business Profile
          </h2>
        </div>
        <p className="text-xs text-muted-foreground max-w-2xl">
          Your business profile is the foundation for your Cash-Flow Digital Twin. Configure your legal name, GSTIN, PAN, and sector to unlock invoice risk analysis and cash-flow projections.
        </p>
      </div>
      <NavLink
        to="/business"
        className="shrink-0 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
      >
        Set Up Profile &rarr;
      </NavLink>
    </div>

    <div
      className="rounded-xl border border-border p-12 text-center"
      style={{ background: 'color-mix(in srgb, var(--color-muted) 30%, transparent)' }}
    >
      <p className="text-muted-foreground text-sm">
        Cash-Flow Digital Twin visualization & stress simulations will be active once your Business Profile is set up.
      </p>
    </div>
  </div>
)

// ── Navigation items ──────────────────────────────────────────
const navItems = [
  { to: '/',             label: 'Dashboard',     icon: LayoutDashboard, end: true },
  { to: '/invoices',     label: 'Invoices',      icon: FileText },
  { to: '/customers',    label: 'Customers',     icon: Users },
  { to: '/transactions', label: 'Transactions',  icon: Receipt },
  { to: '/cashflow',     label: 'Cash Flow',     icon: TrendingUp },
  { to: '/risk',         label: 'Risk & Stress', icon: ShieldAlert },
  { to: '/consents',     label: 'Consents',      icon: ShieldCheck },
  { to: '/business',     label: 'Business',      icon: Building2 },
]

// ── Sidebar ───────────────────────────────────────────────────
function Sidebar() {
  const { user, logout } = useAuthStore()

  return (
    <aside
      className="flex h-screen w-60 flex-col border-r shrink-0"
      style={{
        background: 'var(--color-sidebar)',
        borderColor: 'var(--color-sidebar-border)',
      }}
    >
      {/* Logo */}
      <div
        className="flex h-16 items-center gap-3 px-5 border-b"
        style={{ borderColor: 'var(--color-sidebar-border)' }}
      >
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ background: 'var(--color-primary)' }}
        >
          <TrendingUp className="h-4 w-4" style={{ color: 'var(--color-primary-foreground)' }} />
        </div>
        <div>
          <p
            className="text-sm font-semibold leading-none"
            style={{ color: 'var(--color-sidebar-foreground)' }}
          >
            S42
          </p>
          <p
            className="text-[10px] mt-0.5 leading-none opacity-60"
            style={{ color: 'var(--color-sidebar-accent-foreground)' }}
          >
            Cash Flow Twin
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
                isActive ? 'active-nav' : 'inactive-nav',
              )
            }
            style={({ isActive }) =>
              isActive
                ? {
                    background: 'color-mix(in srgb, var(--color-sidebar-primary) 15%, transparent)',
                    color: 'var(--color-sidebar-primary)',
                  }
                : {
                    color: 'color-mix(in srgb, var(--color-sidebar-foreground) 70%, transparent)',
                  }
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Authenticated User Footer */}
      <div
        className="px-4 py-3 border-t flex flex-col gap-2"
        style={{ borderColor: 'var(--color-sidebar-border)' }}
      >
        {user && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary shrink-0">
              <UserIcon className="h-3.5 w-3.5 text-secondary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-medium leading-none truncate"
                style={{ color: 'var(--color-sidebar-foreground)' }}
              >
                {user.name}
              </p>
              <p
                className="text-[10px] opacity-60 truncate mt-0.5 leading-none"
                style={{ color: 'var(--color-sidebar-accent-foreground)' }}
              >
                {user.email}
              </p>
            </div>
          </div>
        )}

        <button
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-destructive/80 hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>

        <p
          className="text-[10px] opacity-40 text-center mt-1"
          style={{ color: 'var(--color-sidebar-accent-foreground)' }}
        >
          SOAIDEATHON S42 · v1.0.0
        </p>
      </div>
    </aside>
  )
}

// ── Main Protected Layout ──────────────────────────────────────
function AppLayout() {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}

// ── App Shell ─────────────────────────────────────────────────
function App() {
  const initialize = useAuthStore((state) => state.initialize)

  // Initialize auth state from stored token on boot
  useEffect(() => {
    initialize()
  }, [initialize])

  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route
              path="/"
              element={<DashboardPage />}
            />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/cashflow" element={<CashFlow />} />
            <Route path="/risk" element={<RiskAnalysis />} />
            <Route path="/consents" element={<Consents />} />
            <Route path="/business" element={<Business />} />
          </Route>
        </Route>

        {/* Public Consent-Based Lender View */}
        <Route path="/lender-view/:consentId" element={<LenderView />} />

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
