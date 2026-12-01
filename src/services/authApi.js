import { apiRequest, clearAccessToken, getAccessToken, getRefreshToken, setAuthTokens } from './apiClient.js'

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
  const result = await apiRequest(endpoints.login, { method: 'POST', auth: false, body: { email: normalizedEmail, password } })
  if (!result?.accessToken) throw new Error('The API did not return an access token. Check the backend response.')
  setAuthTokens({ access: result.accessToken, refresh: result.refreshToken, expiresAtUtc: result.expiresAtUtc, refreshExpiresAtUtc: result.refreshTokenExpiresAtUtc })

  if (result.mfaRequired || result.requiresTwoStepVerification) {
    clearAccessToken()
    throw new Error('Two-step sign-in is not available in the current backend API. Ask the backend team when MFA endpoints are ready.')
  }
  if (result.mustChangePassword) return { ...result, requiresAccountSetup: true }

  const user = await getSession()
  if (!user) throw new Error('Your credentials were accepted, but the API did not return your account details. Please sign in again.')
  return { ...result, user }
}

/** First-login password change; the backend identifies the user from the bearer token. */
export async function setPassword({ temporaryPassword, newPassword }) {
  await apiRequest(endpoints.changePassword, {
    method: 'POST',
    body: { currentPassword: temporaryPassword, newPassword },
  })
  // The API revokes refresh tokens, but the current access token remains valid until expiry.
  return {}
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
  const activeRefreshToken = getRefreshToken()
  if (activeRefreshToken) {
    try { await apiRequest('/api/auth/logout', { method: 'POST', auth: false, body: { refreshToken: activeRefreshToken } }) }
    catch { /* Always clear the local session even when the API is offline. */ }
  }
  clearAccessToken()
}

export async function beginTwoStepSetup() { throw new Error('Two-step setup is not yet available in the backend.') }
export async function verifyTwoStepSetup() { throw new Error('Two-step setup is not yet available in the backend.') }
export async function skipTwoStepSetup() { throw new Error('Two-step setup is not yet available in the backend.') }
export async function verifyTwoStepSignIn() { throw new Error('Two-step sign-in is not yet available in the backend.') }
