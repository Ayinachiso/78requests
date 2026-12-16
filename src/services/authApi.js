import { apiRequest, clearAccessToken, getAccessToken, setAuthTokens } from './apiClient.js'
import { createDeviceProof } from './deviceProof.js'

const endpoints = {
  login: import.meta.env.VITE_AUTH_LOGIN_ENDPOINT || '/api/auth/login',
  me: import.meta.env.VITE_AUTH_ME_ENDPOINT || '/api/auth/me',
  changePassword: import.meta.env.VITE_AUTH_CHANGE_PASSWORD_ENDPOINT || '/api/auth/change-password',
  acceptInvitation: import.meta.env.VITE_AUTH_ACCEPT_INVITATION_ENDPOINT || '/api/auth/accept-invitation',
  forgotPassword: '/api/auth/forgot-password',
  resetPassword: '/api/auth/reset-password',
}

export async function signIn(email, password) {
  const normalizedEmail = email.trim().toLowerCase()
  // Login returns short-lived tokens; keep them in memory and load permissions from /me.
  const loginUrl = new URL(endpoints.login, import.meta.env.DEV ? window.location.origin : (import.meta.env.VITE_API_BASE_URL || window.location.origin)).toString()
  const proof = await createDeviceProof('POST', loginUrl)
  const result = await apiRequest(endpoints.login, { method: 'POST', auth: false, credentials: 'include', headers: { DPoP: proof }, body: { email: normalizedEmail, password } })
  if (result?.mfaRequired) return { ...result, requiresTwoStepVerification: true, email: normalizedEmail }
  if (!result?.accessToken) throw new Error('We could not sign you in. Check your details and try again.')
  setAuthTokens({ access: result.accessToken, refreshAvailable: result.canRefresh })
  if (result.mustChangePassword) {
    const user = await getSession()
    return { ...result, user, requiresAccountSetup: true }
  }

  const user = await getSession()
  if (!user) throw new Error('We could not load your account details. Please sign in again.')
  return { ...result, user, requiresTwoStepSetup: Boolean(result.twoFactorSetupRequired) }
}

/** First-login password change; the backend identifies the user from the bearer token. */
export async function setPassword({ temporaryPassword, newPassword }) {
  await apiRequest(endpoints.changePassword, {
    method: 'POST',
    body: { currentPassword: temporaryPassword, newPassword },
  })
  // The API keeps the current access token usable so first-login setup can continue.
  return { user: await getSession() }
}

/** Change a signed-in person's password and clear the sessions revoked by the API. */
export async function changeCurrentPassword({ currentPassword, newPassword }) {
  await apiRequest(endpoints.changePassword, {
    method: 'POST',
    body: { currentPassword, newPassword },
  })
  clearAccessToken()
}

export async function acceptInvitation({ token, newPassword }) {
  // Invitation acceptance is public because the one-time token identifies the invited account.
  return apiRequest(endpoints.acceptInvitation, {
    method: 'POST',
    auth: false,
    body: { token, newPassword },
  })
}

/** Password reset links are delivered through the API mailer (Mailpit locally). */
export async function requestPasswordReset(email) {
  return apiRequest(endpoints.forgotPassword, { method: 'POST', auth: false, body: { email: email.trim().toLowerCase() } })
}

export async function resetPassword({ userId, token, newPassword }) {
  // Reset links carry the user ID and one-time token, so this call does not need a session.
  return apiRequest(endpoints.resetPassword, { method: 'POST', auth: false, body: { userId, token, newPassword } })
}

/** The password policy configured by the API; public so setup screens can show it before sign-in. */
export async function getPasswordRules() {
  return apiRequest('/api/auth/password-rules', { auth: false })
}

export async function getSession() {
  if (!getAccessToken()) return null
  try {
    return await apiRequest(endpoints.me)
  } catch {
    clearAccessToken()
    return null
  }
}

/** Revoke the refresh token where possible, then clear the in-memory session. */
export async function signOut() {
  try { await apiRequest('/api/auth/logout', { method: 'POST', auth: false, credentials: 'include' }) }
  catch { /* Always clear the local session even when the API is offline. */ }
  clearAccessToken()
}

export async function beginTwoStepSetup(options = {}) {
  return apiRequest('/api/auth/2fa/setup', { method: 'POST', body: options?.currentCode ? { currentCode: options.currentCode } : undefined })
}
export async function getTwoStepStatus() {
  return apiRequest('/api/auth/2fa')
}
export async function verifyTwoStepSetup({ code }) {
  return apiRequest('/api/auth/2fa/confirm', { method: 'POST', body: { code } })
}
export async function skipTwoStepSetup() {
  throw new Error('This account must finish two-step verification before using the workspace.')
}
export async function verifyTwoStepSignIn({ mfaToken, code }) {
  const url = new URL('/api/auth/verify-mfa', import.meta.env.DEV ? window.location.origin : (import.meta.env.VITE_API_BASE_URL || window.location.origin)).toString()
  const proof = await createDeviceProof('POST', url)
  const result = await apiRequest('/api/auth/verify-mfa', { method: 'POST', auth: false, credentials: 'include', headers: { DPoP: proof }, body: { mfaToken, code } })
  if (!result?.accessToken) throw new Error('We could not finish signing you in. Check your code and try again.')
  setAuthTokens({ access: result.accessToken, refreshAvailable: result.canRefresh })
  const user = await getSession()
  if (!user) throw new Error('We could not load your account details. Please sign in again.')
  return { ...result, user, requiresTwoStepSetup: Boolean(result.twoFactorSetupRequired) }
}
