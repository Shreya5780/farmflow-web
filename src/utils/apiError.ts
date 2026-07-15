import axios from 'axios'

/** Mirrors the backend ApiError envelope (see GlobalExceptionHandler). */
export interface ApiFieldError {
  field: string
  message: string
}

export interface ParsedApiError {
  /** Human-readable top-level message, safe to show in an alert. */
  message: string
  /** Field name -> message, for inline form errors. Empty when not a validation error. */
  fieldErrors: Record<string, string>
}

/**
 * Normalizes any thrown value (axios error, ApiError envelope, plain Error) into a
 * predictable shape the forms can render. Never throws.
 */
export const parseApiError = (err: unknown, fallback: string): ParsedApiError => {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; fieldErrors?: ApiFieldError[] }
      | undefined
    const fieldErrors: Record<string, string> = {}
    if (Array.isArray(data?.fieldErrors)) {
      for (const fe of data!.fieldErrors) {
        if (fe?.field) fieldErrors[fe.field] = fe.message ?? 'Invalid value'
      }
    }
    const message =
      data?.message ??
      (err.response?.status === 0 || err.code === 'ERR_NETWORK'
        ? 'Cannot reach the server. Is the API running?'
        : fallback)
    return { message, fieldErrors }
  }
  if (err instanceof Error && err.message) {
    return { message: err.message, fieldErrors: {} }
  }
  return { message: fallback, fieldErrors: {} }
}
