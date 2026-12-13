import { useEffect, useMemo, useState } from 'react'
import { acceptInvitation } from '../../services/authApi.js'
import { Brand } from '../../components/Brand.jsx'
import PasswordEye from '../../components/PasswordEye.jsx'

const requirements = [
  ['At least 12 characters', (value) => value.length >= 12],
  ['No more than 128 characters', (value) => value.length > 0 && value.length <= 128],
  ['An uppercase and a lowercase letter', (value) => /[a-z]/.test(value) && /[A-Z]/.test(value)],
  ['A number and a symbol', (value) => /\d/.test(value) && /[^A-Za-z0-9]/.test(value)],
]

function AcceptInvitation({ onComplete }) {
  const [token, setToken] = useState(() => {
    const value = new URLSearchParams(window.location.search).get('token') || ''
    // Remove the one-time invitation token before rendering more UI or loading assets.
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
    return value
  })
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() => token ? '' : 'This invitation link is missing or incomplete. Ask your administrator for a new one.')
  const [complete, setComplete] = useState(false)
  const valid = useMemo(() => Boolean(token) && requirements.every(([, check]) => check(password)) && password === confirmPassword, [token, password, confirmPassword])

  useEffect(() => {
    let meta = document.querySelector('meta[name="referrer"]')
    const created = !meta
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'referrer'
      document.head.append(meta)
    }
    const previous = meta.content
    meta.content = 'no-referrer'
    return () => {
      if (created) meta.remove()
      else meta.content = previous
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!token) { setError('This invitation link is missing or incomplete. Ask your administrator for a new one.'); return }
    if (!valid) { setError('Meet each password requirement and confirm the same password.'); return }
    setBusy(true)
    try {
      await acceptInvitation({ token, newPassword: password })
      setToken('')
      setComplete(true)
    } catch (requestError) {
      setError(requestError.message || 'We could not accept this invitation. Ask your administrator for a new link.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="setup-shell invitation-shell password-page-shell">
    <div className="setup-content password-page-content">
      <Brand className="setup-brand" />
      <section className="setup-card challenge-card password-page-card" aria-labelledby="invitation-title">
        <h1 id="invitation-title">{complete ? 'Your account is ready' : 'Set your password'}</h1>
        {complete ? <>
          <p className="setup-description">Your invitation has been accepted. Sign in with your company email and new password.</p>
          <button className="reference-submit setup-submit" type="button" onClick={onComplete}>Go to sign in <span aria-hidden="true">→</span></button>
        </> : <>
          <p className="setup-description">Choose a password for your 78 Requests account. This invitation link can only be used once.</p>
          <form className="setup-form" onSubmit={handleSubmit} noValidate>
            <label className="reference-label" htmlFor="invite-password">New password</label>
            <div className="reference-password">
              <input className="reference-input" id="invite-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} />
              <button className="reference-eye" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)} disabled={busy}><PasswordEye visible={showPassword} /></button>
            </div>
            <label className="reference-label setup-confirm-label" htmlFor="invite-confirm-password">Confirm password</label>
            <div className="reference-password">
              <input className="reference-input" id="invite-confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} disabled={busy} />
              <button className="reference-eye" type="button" aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((value) => !value)} disabled={busy}><PasswordEye visible={showConfirmPassword} /></button>
            </div>
            <ul className="password-rules">{requirements.filter(([label]) => label !== 'No more than 128 characters').map(([label, check]) => <li className={check(password) ? 'rule-passed' : ''} key={label}><span aria-hidden="true">{check(password) ? '✓' : ''}</span>{label}</li>)}<li className={Boolean(password) && password === confirmPassword ? 'rule-passed' : ''}><span aria-hidden="true">{Boolean(password) && password === confirmPassword ? '✓' : ''}</span>Both passwords match</li></ul>
            <p className="reference-error setup-error" role="alert">{error}</p>
            <button className="reference-submit setup-submit" type="submit" disabled={busy || !token}>{busy ? 'Setting password…' : 'Accept invitation'}</button>
          </form>
        </>}
      </section>
    </div>
  </main>
}

export default AcceptInvitation
