import { createDeviceProof } from './deviceProof.js'
import { getSessionTabId } from './sessionTab.js'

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
let sessionGeneration = 0
let activeRefreshTimer = null
let activityMonitorCount = 0
let activityHandler = null
let visibilityHandler = null
let lastActivityAt = 0

const refreshEarlyByMs = 60_000
const activeWindowMs = 5 * 60_000
const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'touchstart']

function clearActiveRefreshTimer() {
  if (activeRefreshTimer !== null) {
    clearTimeout(activeRefreshTimer)
    activeRefreshTimer = null
  }
}

function scheduleActiveRefresh() {
  clearActiveRefreshTimer()
  if (!activityMonitorCount || !canRefresh || !accessToken || !accessTokenExpiresAt) return

  const delay = Math.max(0, accessTokenExpiresAt - Date.now() - refreshEarlyByMs)
  activeRefreshTimer = setTimeout(() => {
    activeRefreshTimer = null
    if (Date.now() - lastActivityAt <= activeWindowMs) void refreshSession()
  }, delay)
}

function recordActivity() {
  lastActivityAt = Date.now()
  if (canRefresh && accessToken && accessTokenExpiresAt - Date.now() <= refreshEarlyByMs) {
    void refreshSession()
  }
}

function notifyUnauthorized() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('78requests:unauthorized'))
}

function refreshSession(force = false) {
  if (!force && !canRefresh) return Promise.resolve(false)
  if (refreshInFlight) return refreshInFlight

  const generation = sessionGeneration
  refreshInFlight = (async () => {
    const url = `${CONFIGURED_API_BASE_URL || window.location.origin}/api/auth/refresh`
    const proof = await createDeviceProof('POST', url)
    const response = await apiRequest('/api/auth/refresh', {
      method: 'POST',
      auth: false,
      credentials: 'include',
      headers: { DPoP: proof },
    })
    if (generation !== sessionGeneration || !response?.accessToken) return false
    setAuthTokens({ access: response.accessToken, refreshAvailable: response.canRefresh ?? true })
    return response
  })().catch((error) => {
    if (error?.status === 401) {
      const hadSession = Boolean(accessToken)
      clearAccessToken()
      if (hadSession) notifyUnauthorized()
    }
    return false
  }).finally(() => { refreshInFlight = null })

  return refreshInFlight
}

export function setAccessToken(token) {
  sessionGeneration += 1
  accessToken = token || null
  accessTokenExpiresAt = tokenExpiry(accessToken || '')
  scheduleActiveRefresh()
}

function tokenExpiry(token) {
  try { return Number(JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp) * 1000 || 0 } catch { return 0 }
}

export function setAuthTokens({ access, expiresAtUtc, refreshExpiresAtUtc, refreshAvailable } = {}) {
  sessionGeneration += 1
  accessToken = access || null
  accessTokenExpiresAt = expiresAtUtc ? Date.parse(expiresAtUtc) : tokenExpiry(accessToken || '')
  canRefresh = refreshAvailable ?? (refreshExpiresAtUtc ? Date.parse(refreshExpiresAtUtc) > Date.now() : false)
  scheduleActiveRefresh()
}

export function clearAccessToken() {
  sessionGeneration += 1
  accessToken = null
  accessTokenExpiresAt = 0
  canRefresh = false
  clearActiveRefreshTimer()
}

export function getAccessToken() {
  return accessToken
}

export function isApiConfigured() {
  return Boolean(API_BASE_URL) || import.meta.env.DEV
}

/** Restore from the HttpOnly refresh cookie after a reload. The access token stays in memory. */
export function restoreSession() {
  if (accessToken) return Promise.resolve({ accessToken })
  return refreshSession(true)
}

/** Refresh shortly before expiry while the person is interacting with the app. */
export function startActiveSessionRefresh() {
  if (typeof window === 'undefined') return () => {}

  activityMonitorCount += 1
  if (activityMonitorCount === 1) {
    lastActivityAt = Date.now()
    activityHandler = () => recordActivity()
    visibilityHandler = () => {
      if (document.visibilityState === 'visible') recordActivity()
    }
    for (const eventName of activityEvents) window.addEventListener(eventName, activityHandler, { passive: true })
    document.addEventListener('visibilitychange', visibilityHandler)
  }
  scheduleActiveRefresh()

  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    activityMonitorCount = Math.max(0, activityMonitorCount - 1)
    if (!activityMonitorCount) {
      for (const eventName of activityEvents) window.removeEventListener(eventName, activityHandler)
      document.removeEventListener('visibilitychange', visibilityHandler)
      activityHandler = null
      visibilityHandler = null
      clearActiveRefreshTimer()
    }
  }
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
    if (requestOptions.credentials === 'include') headers.set('X-Session-Tab', getSessionTabId())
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

  if (auth && canRefresh && accessToken && accessTokenExpiresAt && accessTokenExpiresAt - Date.now() < refreshEarlyByMs) {
    await refreshSession()
  }
  let response = await send(accessToken)
  if (response.status === 401 && auth && canRefresh && await refreshSession()) response = await send(accessToken)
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
      notifyUnauthorized()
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
