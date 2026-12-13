import { createDeviceProof } from './deviceProof.js'

// A hosted build can be pointed at a temporary API origin with the apiBaseUrl query parameter.
const apiOverride = typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).get('apiBaseUrl')
  : ''
const apiBaseCandidate = (apiOverride || import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
const API_BASE_URL_ERROR = (() => {
  if (!apiBaseCandidate) return ''
  try {
    const parsed = new URL(apiBaseCandidate)
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      return 'invalid'
    }
    return ''
  } catch {
    return 'invalid'
  }
})()
const CONFIGURED_API_BASE_URL = API_BASE_URL_ERROR ? '' : apiBaseCandidate
// In Vite development, call the same-origin /api proxy.
const API_BASE_URL = import.meta.env.DEV ? '' : CONFIGURED_API_BASE_URL
let accessToken = null
let accessTokenExpiresAt = 0
let refreshInFlight = null
let canRefresh = false

export function setAccessToken(token) {
  accessToken = token || null
  if (!token) accessTokenExpiresAt = 0
}

function tokenExpiry(token) {
  try { return Number(JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp) * 1000 || 0 } catch { return 0 }
}

export function setAuthTokens({ access, expiresAtUtc, refreshExpiresAtUtc, refreshAvailable } = {}) {
  accessToken = access || null
  accessTokenExpiresAt = expiresAtUtc ? Date.parse(expiresAtUtc) : tokenExpiry(accessToken || '')
  canRefresh = refreshAvailable ?? (refreshExpiresAtUtc ? Date.parse(refreshExpiresAtUtc) > Date.now() : false)
}

export function clearAccessToken() {
  accessToken = null
  accessTokenExpiresAt = 0
  canRefresh = false
  refreshInFlight = null
}

export function getAccessToken() {
  return accessToken
}

export function isApiConfigured() {
  return Boolean(API_BASE_URL) || import.meta.env.DEV
}

function fallbackForStatus(status) {
  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to do that. Contact your administrator if you need access.'
  if (status === 404) return 'We could not find that information. Refresh the page and try again.'
  if (status === 409) return 'This item has changed or is no longer available. Refresh the page and try again.'
  if (status >= 500) return 'Something went wrong while saving your changes. Please try again.'
  return 'We could not complete that action. Please check the details and try again.'
}

function cleanMessage(value, status) {
  if (typeof value !== 'string') return fallbackForStatus(status)
  const message = value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  const exposesTechnicalDetail = !message
    || /localhost|127\.0\.0\.1|https?:\/\/|\b(?:error|status|http)\D{0,12}\d{3}\b|\b(?:404|500|502|503|504)\b|\/api\/|swagger|openapi|stack trace|exception|failed to fetch|cors|sql\b|ERR_[A-Z_]+|TypeError/i.test(message)
    || /^(?:not found|bad request|internal server error|service unavailable)$/i.test(message)
  return exposesTechnicalDetail ? fallbackForStatus(status) : message
}

export function userFacingErrorMessage(error, fallback = 'We could not complete that action. Please try again.') {
  const status = Number(error?.status) || 0
  if (error?.name === 'AbortError') return 'That took too long. Please try again.'
  if (error instanceof TypeError || /failed to fetch|networkerror/i.test(error?.message || '')) {
    return 'We could not connect just now. Check your connection and try again.'
  }
  if (!error?.message && !error) return fallback
  const message = cleanMessage(error?.message || error, status)
  if (!status && message === fallbackForStatus(0)) return fallback
  return message || fallback
}

/**
 * Shared JSON request helper for the ASP.NET Core API. Authenticated requests
 * receive the in-memory bearer token automatically. Never put API secrets in
 * VITE_ environment vars; Vite exposes those values in the browser bundle.
 */
export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL && !import.meta.env.DEV) {
    throw new Error('The workspace could not connect right now. Please try again later.')
  }
  if (!path || !path.startsWith('/')) {
    throw new Error('We could not complete that action. Please try again.')
  }

  const { auth = true, responseType = 'json', ...requestOptions } = options
  const send = async (token) => {
    const headers = new Headers(requestOptions.headers)
    if (auth && token) headers.set('Authorization', `Bearer ${token}`)
    const body = options.body
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
    const isAlreadyEncoded = isFormData || typeof body === 'string'
      || (typeof Blob !== 'undefined' && body instanceof Blob)
      || body instanceof URLSearchParams
    headers.set('Accept', 'application/json')
    if (body !== undefined && body !== null && !isAlreadyEncoded) headers.set('Content-Type', 'application/json')

    try {
      return await fetch(`${API_BASE_URL}${path}`, {
        ...requestOptions,
        headers,
        body: body !== undefined && body !== null && !isAlreadyEncoded ? JSON.stringify(body) : body,
      })
    } catch {
      throw new Error('We could not connect just now. Check your connection and try again.')
    }
  }

  const refresh = async () => {
    // The refresh credential is an HttpOnly cookie, so it is intentionally
    // never available to JavaScript. `canRefresh` tracks whether the current
    // login session is allowed to use that cookie.
    if (!canRefresh) return false
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        const url = `${CONFIGURED_API_BASE_URL || window.location.origin}/api/auth/refresh`
        const proof = await createDeviceProof('POST', url)
        const response = await apiRequest('/api/auth/refresh', { method: 'POST', auth: false, credentials: 'include', headers: { DPoP: proof } })
        if (!response?.accessToken) throw new Error('Your session could not be renewed. Sign in again to continue.')
        setAuthTokens({ access: response.accessToken, refreshAvailable: response.canRefresh ?? true })
        return true
      })().catch(() => false).finally(() => { refreshInFlight = null })
    }
    return refreshInFlight
  }

  if (auth && accessToken && accessTokenExpiresAt && accessTokenExpiresAt - Date.now() < 30_000) await refresh()
  let response = await send(accessToken)
  if (response.status === 401 && auth && canRefresh && await refresh()) response = await send(accessToken)
  if (response.status === 204) return null
  if (responseType === 'blob' && response.ok) return response.blob()

  const contentType = response.headers.get('content-type') || ''
  const rawPayload = await response.text()
  const isJsonResponse = contentType.includes('application/json') || contentType.includes('+json')
  let payload = rawPayload
  if (isJsonResponse && rawPayload) {
    try {
      payload = JSON.parse(rawPayload)
    } catch {
      // Preserve the raw response as a useful error message if JSON is malformed.
    }
  }

  if (!response.ok) {
    // ASP.NET Core can return ProblemDetails; retain a useful message for the UI.
    const validationError = typeof payload === 'object' && payload.errors
      ? Object.values(payload.errors).flat().find((error) => typeof error === 'string')
      : undefined
    if (response.status === 401 && auth) {
      clearAccessToken()
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('78requests:unauthorized'))
    }
    const message = typeof payload === 'object' && payload !== null
      ? payload.message || payload.detail || validationError || payload.title
      : payload
    const error = new Error(cleanMessage(message, response.status))
    error.status = response.status
    error.code = typeof payload === 'object' && payload !== null ? payload.code : undefined
    error.details = payload
    throw error
  }

  return responseType === 'blob' ? response.blob() : payload
}
