import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { landingPathForRole } from '../pages/authRouting'
import type { Role } from '../types'

interface RequireRoleProps {
  allow: Role[]
  children: ReactNode
}

/**
 * Gate a route by role. Unauthenticated users are sent to login (remembering where
 * they were headed); authenticated users lacking the role go to their own landing.
 */
const RequireRole = ({ allow, children }: RequireRoleProps) => {
  const { user, isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  if (!allow.includes(user.role)) {
    return <Navigate to={landingPathForRole(user.role)} replace />
  }
  return <>{children}</>
}

export default RequireRole
