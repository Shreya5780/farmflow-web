// Single source of truth for the persisted session, shared by the HTTP layer
// (to attach the Bearer token) and AuthContext (to hydrate/update React state).

import type { AuthUser } from '../types'

const STORAGE_KEY = 'farmplan.auth'

export interface StoredAuth {
  token: string
  user: AuthUser
}

export const readAuth = (): StoredAuth | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredAuth) : null
  } catch {
    return null
  }
}

export const writeAuth = (auth: StoredAuth): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))
}

export const clearAuth = (): void => {
  localStorage.removeItem(STORAGE_KEY)
}

export const readToken = (): string | null => readAuth()?.token ?? null
