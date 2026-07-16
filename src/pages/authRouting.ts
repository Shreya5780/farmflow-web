import type { Role } from '../types'

/** Where a user lands after authenticating, based on their role. */
export const landingPathForRole = (role: Role): string =>
  role === 'CUSTOMER' ? '/market' : '/'
