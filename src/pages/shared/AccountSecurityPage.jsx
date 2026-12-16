import { useEffect, useState } from 'react'
import { Button, Notice, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import { beginTwoStepSetup, getTwoStepStatus, verifyTwoStepSetup } from '../../services/authApi.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { apiItems } from '../../services/useApiResource.js'
import { userFacingErrorMessage } from '../../services/apiClient.js'
import '../../styles/account-security.css'

export default function AccountSecurityPage({ currentUser, onCurrentUserUpdated }) {
  const [status, setStatus] = useState(null)
  const [enrollment, setEnrollment] = useState(null)
  const [currentCode, setCurrentCode] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [passkeys, setPasskeys] = useState([])
  const [passkeyPassword, setPasskeyPassword] = useState('')
  const [passkeyName, setPasskeyName] = useState('')
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [passkeyError, setPasskeyError] = useState('')
  const [passkeyNotice, setPasskeyNotice] = useState('')
  const [passkeysLoading, setPasskeysLoading] = useState(true)

  useEffect(() => {
    let active = true
    getTwoStepStatus()
      .then((result) => { if (active) setStatus(result) })
      .catch((requestError) => { if (active) setError(userFacingErrorMessage(requestError, 'Could not check your sign-in security.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    passkeyApi.list()
      .then((result) => { if (active) setPasskeys(apiItems(result)) })
      .catch((requestError) => { if (active) setPasskeyError(userFacingErrorMessage(requestError, 'Could not load your passkeys.')) })
      .finally(() => { if (active) setPasskeysLoading(false) })
    return () => { active = false }
  }, [])

  async function registerPasskey(event) {
    event.preventDefault()
    setPasskeyBusy(true); setPasskeyError(''); setPasskeyNotice('')
    try {
      const created = await passkeyApi.register(passkeyPassword, passkeyName.trim() || 'This device')
      setPasskeys((current) => [...current, created])
      setPasskeyPassword(''); setPasskeyName('')
      setPasskeyNotice('Passkey added to your account.')
    } catch (requestError) {
      setPasskeyError(userFacingErrorMessage(requestError, 'Could not add a passkey.'))
    } finally { setPasskeyBusy(false) }
  }

  async function removePasskey(id) {
    setPasskeyBusy(true); setPasskeyError(''); setPasskeyNotice('')
    try {
      await passkeyApi.remove(id)
      setPasskeys((current) => current.filter((passkey) => passkey.id !== id))
      setPasskeyNotice('Passkey removed from your account.')
    } catch (requestError) {
      setPasskeyError(userFacingErrorMessage(requestError, 'Could not remove the passkey.'))
    } finally { setPasskeyBusy(false) }
  }

  async function startSetup() {
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await beginTwoStepSetup(status?.enabled ? { currentCode: currentCode.trim() } : undefined)
      setEnrollment(result); setCode('')
      setNotice(status?.enabled ? 'Add the replacement key to your authenticator, then verify it below.' : 'Add this key to your authenticator app, then verify it below.')
    } catch (requestError) { setError(userFacingErrorMessage(requestError, 'Could not start authenticator setup.')) }
    finally { setBusy(false) }
  }

  async function confirmSetup(event) {
    event.preventDefault()
    if (!/^\d{6}$/.test(code)) { setError('Enter the six-digit code from your authenticator app.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = await verifyTwoStepSetup({ code })
      setStatus(updated); setEnrollment(null); setCode(''); setCurrentCode('')
      onCurrentUserUpdated?.({ ...currentUser, twoFactorEnabled: true, twoFactorRequired: updated.required })
      setNotice('Two-factor authentication is set up for this account.')
    } catch (requestError) { setError(userFacingErrorMessage(requestError, 'That code could not be verified. Check the code and try again.')) }
    finally { setBusy(false) }
  }

  async function copyKey() {
    try { await navigator.clipboard.writeText(enrollment.sharedKey); setNotice('Setup key copied.') }
    catch { setNotice('Copy was blocked by the browser. You can still select the key and copy it manually.') }
  }

  return <main className="account-security-page">
    <PageTitle eyebrow="Your account" title="Sign-in security" description="Set up an authenticator app to protect your account and approve a Super Admin handover." />
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} />
    <FeedbackToast message={passkeyError} type="error" onClose={() => setPasskeyError('')} />
    <FeedbackToast message={passkeyNotice} type="success" onClose={() => setPasskeyNotice('')} />
    <FeedbackToast message={loading && passkeysLoading ? 'Checking account security and passkeys…' : loading ? 'Checking your account…' : passkeysLoading ? 'Checking your passkeys…' : ''} type="loading" onClose={() => {}} />
    <Surface className="account-security-card">
      <div className="account-security-status-mark" aria-hidden="true">{status?.enabled ? '✓' : '⌑'}</div>
      <div className="account-security-summary"><span className={`account-security-pill${status?.enabled ? ' is-on' : ''}`}>{loading ? 'Checking status' : status?.enabled ? 'Protected' : status?.required ? 'Setup required' : 'Not set up'}</span><h2>{status?.enabled ? 'Authenticator is on' : 'Add an authenticator app'}</h2><p>{status?.enabled ? 'Your account asks for a code at sign-in. You can replace the authenticator if you still have access to the current one.' : 'Use any TOTP authenticator, such as Google Authenticator, Microsoft Authenticator or Authy.'}</p></div>
      {loading ? null : !enrollment && <div className="account-security-start">
        {status?.enabled && <label>Code from your current authenticator<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={currentCode} onChange={(event) => setCurrentCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" /></label>}
        <Button disabled={busy || (status?.enabled && currentCode.length !== 6)} onClick={startSetup}>{busy ? 'Starting…' : status?.enabled ? 'Replace authenticator' : 'Set up two-factor authentication'}</Button>
      </div>}
      {enrollment && <div className="account-security-enrollment">
        <div className="account-security-key"><span>Setup key</span><code>{enrollment.sharedKey}</code><Button variant="secondary" onClick={copyKey}>Copy key</Button></div>
        <a className="account-security-app-link" href={enrollment.authenticatorUri}>Open in an authenticator app</a>
        <form onSubmit={confirmSetup} className="account-security-confirm"><label>Enter the six-digit code from the new authenticator<input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" /></label><Button disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify and turn on'}</Button></form>
        <button type="button" className="account-security-cancel" disabled={busy} onClick={() => { setEnrollment(null); setCode('') }}>Cancel setup</button>
      </div>}
      {status?.setupInProgress && !enrollment && <p className="account-security-hint">A previous setup was not confirmed. Start again to create a fresh setup key.</p>}
    </Surface>
    <Surface className="account-security-passkeys">
      <div className="account-security-passkey-heading"><div><h2>Passkeys</h2><p>Register a passkey to approve requests when your role requires it. Use Face ID, a fingerprint or your device PIN.</p></div><span>{passkeysLoading ? 'Checking' : `${passkeys.length} saved`}</span></div>
      {passkeysLoading ? null : passkeys.length > 0 ? <div className="account-security-passkey-list">{passkeys.map((passkey) => <div className="account-security-passkey-row" key={passkey.id}><span aria-hidden="true">✓</span><div><b>{passkey.name || 'Passkey'}</b><small>Added {passkey.createdAt ? new Date(passkey.createdAt).toLocaleDateString() : 'to this account'}{passkey.isSynced ? ' · synced' : ''}</small></div><Button variant="secondary" disabled={passkeyBusy} onClick={() => removePasskey(passkey.id)}>Remove</Button></div>)}</div> : <p className="account-security-loading">No passkeys registered yet.</p>}
      <form className="account-security-passkey-form" onSubmit={registerPasskey}>
        <label>Confirm your current password<input type="password" autoComplete="current-password" required value={passkeyPassword} onChange={(event) => setPasskeyPassword(event.target.value)} /></label>
        <label>Name this device<input maxLength={50} value={passkeyName} onChange={(event) => setPasskeyName(event.target.value)} placeholder="For example, Work laptop" /></label>
        <Button type="submit" disabled={passkeyBusy || passkeysLoading}>{passkeyBusy ? 'Working…' : 'Add a passkey'}</Button>
      </form>
    </Surface>
    {status?.required && !status?.enabled && <Notice tone="warning">Your role requires two-factor authentication. Finish setup before continuing to protected areas.</Notice>}
  </main>
}
