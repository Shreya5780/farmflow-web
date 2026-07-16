import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { api } from '../services/api'
import { clearAuth, readAuth, writeAuth } from '../services/authToken'
import type { AuthUser, SignupInput } from '../types'

interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  signup: (input: SignupInput) => Promise<AuthUser>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAuthenticated: false,
  login: async () => {
    throw new Error('AuthProvider missing')
  },
  signup: async () => {
    throw new Error('AuthProvider missing')
  },
  logout: () => {},
})

export const useAuth = () => useContext(AuthContext)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  // Hydrate synchronously from storage so a refresh keeps the user signed in.
  const [user, setUser] = useState<AuthUser | null>(() => readAuth()?.user ?? null)

  const persist = useCallback((result: AuthUser & { token: string }) => {
    const { token, ...authUser } = result
    writeAuth({ token, user: authUser })
    setUser(authUser)
    return authUser
  }, [])

  const login = useCallback(
    async (email: string, password: string) => persist(await api.login(email, password)),
    [persist],
  )

  const signup = useCallback(
    async (input: SignupInput) => persist(await api.signup(input)),
    [persist],
  )

  const logout = useCallback(() => {
    clearAuth()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated: Boolean(user), login, signup, logout }),
    [user, login, signup, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
