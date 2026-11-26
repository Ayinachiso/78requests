import demoQrCode from '../assets/images/demo-authenticator-qr.png'
import { apiRequest, clearAccessToken, getAccessToken, setAccessToken } from './apiClient.js'

const endpoints = {
  login: import.meta.env.VITE_AUTH_LOGIN_ENDPOINT || '/api/auth/login',
  me: import.meta.env.VITE_AUTH_ME_ENDPOINT || '/api/auth/me',
  changePassword: import.meta.env.VITE_AUTH_CHANGE_PASSWORD_ENDPOINT || '/api/auth/change-password',
  acceptInvitation: import.meta.env.VITE_AUTH_ACCEPT_INVITATION_ENDPOINT || '/api/auth/accept-invitation',
}

const DEMO_SESSION_KEY = '78requests.demo.session'
const DEMO_ACCOUNTS = {
  'superadmin@company.com': { role: 'superadmin', displayName: 'Demo Super Admin', requiresPasswordSetup: true },
  'admin@company.com': { role: 'admin', displayName: 'Demo Admin', requiresInvitePasswordReset: true },
  'employee@company.com': { role: 'employee', displayName: 'Demo Employee', requiresInvitePasswordReset: true },
  'approver@company.com': { role: 'approver', displayName: 'Demo Approver', requiresInvitePasswordReset: true },
  'finance@company.com': { role: 'finance', displayName: 'Demo Finance Officer', requiresInvitePasswordReset: true },
  'admin@78requests.test': { password: 'Demo1234!', requiresPasswordSetup: false },
  'setup@78requests.test': { password: 'TempPass123!', requiresPasswordSetup: true },
  'sade.ogunleye@bank78.co': { password: null, requiresPasswordSetup: true },
  'adaeze.okafor@bank78.co': { password: null, requiresPasswordSetup: true },
  'secure@78requests.test': { password: 'Demo1234!', requiresTwoStepVerification: true },
}

export async function signIn(email, password) {
  const normalizedEmail = email.trim().toLowerCase()
  // These preview identities remain available with the API configured so every auth screen
  // can be demonstrated before its matching backend endpoint is implemented.
  const demoAccount = DEMO_ACCOUNTS[normalizedEmail]
  if (demoAccount) {
    if (!password) throw new Error('Enter your password.')
    if (demoAccount.role) {
      if (demoAccount.requiresPasswordSetup) {
        return { requiresAccountSetup: true, setupToken: 'demo-setup', role: demoAccount.role, demo: true }
      }
      if (demoAccount.requiresInvitePasswordReset) {
        return { requiresInvitePasswordReset: true, email: normalizedEmail, role: demoAccount.role, demo: true }
      }
      saveDemoSession(normalizedEmail, demoAccount.role, demoAccount.displayName)
      return { user: { email: normalizedEmail, roles: [demoAccount.role], fullName: demoAccount.displayName }, demo: true }
    }
    if (demoAccount.password && password !== demoAccount.password) throw new Error('Incorrect password. Check your details and try again.')
    if (demoAccount.requiresPasswordSetup) return { requiresAccountSetup: true, setupToken: 'demo-setup' }
    if (demoAccount.requiresTwoStepVerification) return { requiresTwoStepVerification: true, challengeToken: 'demo-challenge' }
    saveDemoSession(normalizedEmail)
    return { user: { email: normalizedEmail } }
  }

  const result = await apiRequest(endpoints.login, { method: 'POST', auth: false, body: { email: normalizedEmail, password } })
  if (!result?.accessToken) throw new Error('The API did not return an access token. Check the backend response.')
  setAccessToken(result.accessToken)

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
export async function setPassword({ email, temporaryPassword, newPassword }) {
  const normalizedEmail = email.trim().toLowerCase()
  if (DEMO_ACCOUNTS[normalizedEmail]?.requiresPasswordSetup) {
    const configuredPassword = DEMO_ACCOUNTS[normalizedEmail].password
    if (configuredPassword && temporaryPassword !== configuredPassword) throw new Error('Incorrect temporary password.')
    saveDemoSession(normalizedEmail)
    return { setupToken: 'demo-setup', requiresTwoStepSetup: DEMO_ACCOUNTS[normalizedEmail].role === 'superadmin' }
  }
  await apiRequest(endpoints.changePassword, {
    method: 'POST',
    body: { currentPassword: temporaryPassword, newPassword },
  })
  return {}
}

export async function acceptInvitation({ token, newPassword }) {
  return apiRequest(endpoints.acceptInvitation, {
    method: 'POST',
    auth: false,
    body: { token, newPassword },
  })
}

export async function getSession() {
  try {
    const demoSession = JSON.parse(localStorage.getItem(DEMO_SESSION_KEY) || 'null')
    if (demoSession?.email) return demoSession
  } catch {
    localStorage.removeItem(DEMO_SESSION_KEY)
  }
  if (!getAccessToken()) return null
  try {
    return await apiRequest(endpoints.me)
  } catch {
    clearAccessToken()
    return null
  }
}

/** Current API has no logout/revocation endpoint; clear the in-memory token. */
export async function signOut() {
  clearAccessToken()
  try { localStorage.removeItem(DEMO_SESSION_KEY) } catch { /* Session is cleared in memory either way. */ }
}

export async function requestPasswordReset() {
  return { demo: true }
}

/** Finish the demo invite flow after the invitee chooses a new password. */
export function completeDemoInvitePasswordReset(email) {
  const normalizedEmail = email.trim().toLowerCase()
  const account = DEMO_ACCOUNTS[normalizedEmail]
  if (!account?.requiresInvitePasswordReset) return false
  saveDemoSession(normalizedEmail, account.role, account.displayName)
  return true
}

// MFA is simulated in the browser until the backend publishes MFA endpoints.
export async function beginTwoStepSetup() {
  return { demo: true, qrCodeDataUrl: demoQrCode, secret: 'JBSW Y3DP EHPK 3PXP', setupToken: 'demo-setup' }
}

export async function verifyTwoStepSetup({ email, code }) {
  if (DEMO_ACCOUNTS[email.trim().toLowerCase()]?.requiresPasswordSetup) {
    if (!/^\d{6}$/.test(code)) throw new Error('Enter a 6-digit code.')
    saveDemoSession(email.trim().toLowerCase())
    return {}
  }
  if (!/^\d{6}$/.test(code)) throw new Error('Enter a 6-digit code.')
  saveDemoSession(email.trim().toLowerCase())
  return { demo: true }
}

export async function skipTwoStepSetup({ email }) {
  if (DEMO_ACCOUNTS[email.trim().toLowerCase()]?.requiresPasswordSetup) {
    saveDemoSession(email.trim().toLowerCase())
    return {}
  }
  saveDemoSession(email.trim().toLowerCase())
  return { demo: true }
}

export async function verifyTwoStepSignIn({ email, code }) {
  if (email.toLowerCase() === 'secure@78requests.test') {
    if (!/^\d{6}$/.test(code)) throw new Error('Enter a 6-digit code.')
    saveDemoSession(email.toLowerCase())
    return {}
  }
  if (!/^\d{6}$/.test(code)) throw new Error('Enter a 6-digit code.')
  saveDemoSession(email.toLowerCase())
  return { demo: true }
}

function saveDemoSession(email, role, fullName) {
  const previewAccount = DEMO_ACCOUNTS[email]
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({
    email,
    role: role || previewAccount?.role,
    roles: role || previewAccount?.role ? [role || previewAccount.role] : undefined,
    fullName: fullName || previewAccount?.displayName,
  }))
}
