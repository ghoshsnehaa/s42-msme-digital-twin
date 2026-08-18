// ─────────────────────────────────────────────────────────────
//  src/components/ProtectedRoute.jsx
//  Route guard wrapping protected layout & pages.
// ─────────────────────────────────────────────────────────────
import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { TrendingUp } from 'lucide-react'

export function ProtectedRoute() {
  const { user, token, isInitializing } = useAuthStore()

  // 1. Show loading screen while checking stored JWT token on startup
  if (isInitializing) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary animate-pulse">
            <TrendingUp className="h-5 w-5 text-primary-foreground" />
          </div>
          <p className="text-xs font-medium text-muted-foreground">
            Initializing session...
          </p>
        </div>
      </div>
    )
  }

  // 2. Redirect to /login if unauthenticated
  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  // 3. Render protected route content via Outlet
  return <Outlet />
}

export default ProtectedRoute
