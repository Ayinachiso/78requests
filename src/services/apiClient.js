// A hosted build can be pointed at a developer's local API with
// ?apiBaseUrl=http%3A%2F%2Flocalhost%3A8080. Reloading without it restores the deploy default.
const apiOverride = typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).get('apiBaseUrl')
  : ''
const apiBaseCandidate = (apiOverride || import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
const API_BASE_URL_ERROR = (() => {
  if (!apiBaseCandidate) return ''
  try {
    const parsed = new URL(apiBaseCandidate)
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      return 'The API address must be an HTTP or HTTPS origin, such as http://localhost:8080.'
    }
    return ''
  } catch {
    return 'The API address is invalid. Use an origin such as http://localhost:8080.'
  }
})()
const CONFIGURED_API_BASE_URL = API_BASE_URL_ERROR ? '' : apiBaseCandidate
// In Vite development, call the same-origin /api proxy to avoid browser CORS
// failures when the frontend is opened as localhost or 127.0.0.1.
const API_BASE_URL = import.meta.env.DEV ? '' : CONFIGURED_API_BASE_URL
let accessToken = null
let refreshToken = null
let accessTokenExpiresAt = 0
let refreshInFlight = null

export function setAccessToken(token) {
  accessToken = token || null
  if (!token) accessTokenExpiresAt = 0
}

export function setAuthTokens({ access, refresh, expiresAtUtc, refreshExpiresAtUtc } = {}) {
  accessToken = access || null
  refreshToken = refresh || null
  accessTokenExpiresAt = expiresAtUtc ? Date.parse(expiresAtUtc) : 0
  if (refreshExpiresAtUtc && Date.parse(refreshExpiresAtUtc) <= Date.now()) refreshToken = null
}

export function clearAccessToken() {
  accessToken = null
  refreshToken = null
  accessTokenExpiresAt = 0
  refreshInFlight = null
}

export function getAccessToken() {
  return accessToken
}

export function getRefreshToken() {
  return refreshToken
}

export function isApiConfigured() {
  return Boolean(API_BASE_URL) || import.meta.env.DEV
}

/**
 * Shared JSON request helper for the ASP.NET Core API. Authenticated requests
 * receive the in-memory bearer token automatically. Never put API secrets in
 * VITE_ environment vars; Vite exposes those values in the browser bundle.
 */
export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL && !import.meta.env.DEV) {
    throw new Error(API_BASE_URL_ERROR || 'Set VITE_API_BASE_URL or pass apiBaseUrl in the page URL before making API requests.')
  }
  if (!path || !path.startsWith('/')) {
    throw new Error('API routes must be absolute paths beginning with /.')
  }

  const { auth = true, ...requestOptions } = options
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
      const apiAddress = CONFIGURED_API_BASE_URL || 'http://localhost:8080'
      const target = import.meta.env.DEV ? `the local API proxy (${apiAddress})` : API_BASE_URL
      throw new Error(`Could not reach ${target}. Check that the backend is running and that its address is correct.`)
    }
  }

  const refresh = async () => {
    if (!refreshToken) return false
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        const response = await apiRequest('/api/auth/refresh', { method: 'POST', auth: false, body: { refreshToken } })
        if (!response?.accessToken || !response?.refreshToken) throw new Error('The API did not return refreshed session tokens.')
        setAuthTokens({ access: response.accessToken, refresh: response.refreshToken, expiresAtUtc: response.expiresAtUtc, refreshExpiresAtUtc: response.refreshTokenExpiresAtUtc })
        return true
      })().catch(() => false).finally(() => { refreshInFlight = null })
    }
    return refreshInFlight
  }

  if (auth && accessToken && accessTokenExpiresAt && accessTokenExpiresAt - Date.now() < 30_000) await refresh()
  let response = await send(accessToken)
  if (response.status === 401 && auth && refreshToken && await refresh()) response = await send(accessToken)
  if (response.status === 204) return null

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
    throw new Error(message || `Request failed with status ${response.status}.`)
  }

  return payload
}
