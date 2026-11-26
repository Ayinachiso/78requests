const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '')
const DEMO_SESSION_KEY = '78requests.demo.session'
let accessToken = null

function hasDemoPreviewSession() {
  try {
    const session = JSON.parse(localStorage.getItem(DEMO_SESSION_KEY) || 'null')
    return Boolean(session?.email && session?.role)
  } catch {
    return false
  }
}

export function setAccessToken(token) {
  accessToken = token || null
}

export function clearAccessToken() {
  accessToken = null
}

export function getAccessToken() {
  return accessToken
}

export function isApiConfigured() {
  // Preview users should see fixture data, even when a local API URL is configured.
  return Boolean(API_BASE_URL) && !hasDemoPreviewSession()
}

/**
 * Shared JSON request helper for the ASP.NET Core API. Authenticated requests
 * receive the in-memory bearer token automatically. Never put API secrets in
 * VITE_ environment vars; Vite exposes those values in the browser bundle.
 */
export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error('Set VITE_API_BASE_URL before making API requests.')
  }
  if (!path || !path.startsWith('/')) {
    throw new Error('API routes must be absolute paths beginning with /.')
  }

  const { auth = true, ...requestOptions } = options
  const headers = new Headers(requestOptions.headers)
  if (auth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const body = options.body
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const isAlreadyEncoded = isFormData || typeof body === 'string'
    || (typeof Blob !== 'undefined' && body instanceof Blob)
    || body instanceof URLSearchParams
  headers.set('Accept', 'application/json')
  if (body !== undefined && body !== null && !isAlreadyEncoded) {
    headers.set('Content-Type', 'application/json')
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...requestOptions,
      headers,
      body: body !== undefined && body !== null && !isAlreadyEncoded ? JSON.stringify(body) : body,
    })
  } catch {
    throw new Error(`Could not reach the API at ${API_BASE_URL}. Check that the backend is running and allows this frontend origin.`)
  }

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
