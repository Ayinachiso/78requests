import { useState } from 'react'
import { Brand } from '../../components/Brand.jsx'
import PasswordEye from '../../components/PasswordEye.jsx'
import { resetPassword } from '../../services/authApi.js'

const checks = [
  ['At least 12 characters', (value) => value.length >= 12],
  ['No more than 128 characters', (value) => value.length > 0 && value.length <= 128],
  ['An upper and a lower case letter', (value) => /[a-z]/.test(value) && /[A-Z]/.test(value)],
  ['A number and a symbol', (value) => /\d/.test(value) && /[^A-Za-z0-9]/.test(value)],
]

function ResetPassword({ onComplete, mode = 'standard', completionLabel = 'Back to sign in', userId, token }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [complete, setComplete] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const valid = checks.every(([, test]) => test(password)) && password.length <= 128 && password === confirmation

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!valid) { setError('Meet each password requirement and confirm the same password.'); return }
    if (!userId || !token) { setError('This reset link is incomplete. Request a new password reset email.'); return }
    setBusy(true)
    try { await resetPassword({ userId, token, newPassword: password }); setComplete(true) }
    catch (requestError) { setError(requestError.message || 'This reset link could not be used. Request a new one.'); }
    finally { setBusy(false) }
  }

  return <main className={`auth-recovery-shell auth-password-reset-shell password-page-shell ${mode === 'invitation' ? 'auth-invitation-reset-shell' : ''}`}>
    <Brand className="auth-recovery-brand" />
    <section className="auth-recovery-card auth-reset-card password-page-card" aria-labelledby="reset-title">
      {complete ? <>
        <span className="auth-recovery-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m8 16 5 5L24 9" /></svg></span>
        <h1 id="reset-title">Password updated</h1>
        <p className="auth-subtitle">Your password has been updated. Sign in with your new password.</p>
        <button className="reference-submit" type="button" onClick={onComplete}>{completionLabel}</button>
      </> : <>
        <h1 id="reset-title">Choose a new password</h1>
        <p className="auth-subtitle">{mode === 'invitation' ? 'This replaces the temporary password from IT. You’ll use the new password the next time you sign in.' : 'Pick a password you haven’t used before. You’ll still need a code from your authenticator app to sign in.'}</p>
        <form className="reference-form" onSubmit={submit} noValidate>
          <label className="reference-label" htmlFor="reset-new-password">New password</label>
          <div className="reference-password"><input className="reference-input" id="reset-new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /><button className="reference-eye" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}><PasswordEye visible={showPassword} /></button></div>
          <label className="reference-label setup-confirm-label" htmlFor="reset-confirm-password">Confirm new password</label>
          <div className="reference-password"><input className="reference-input" id="reset-confirm-password" type={showConfirmation ? 'text' : 'password'} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /><button className="reference-eye" type="button" aria-label={showConfirmation ? 'Hide password' : 'Show password'} onClick={() => setShowConfirmation((value) => !value)}><PasswordEye visible={showConfirmation} /></button></div>
          <ul className="password-rules">{checks.filter(([label]) => label !== 'No more than 128 characters').map(([label, test]) => <li className={test(password) ? 'rule-passed' : ''} key={label}><span aria-hidden="true">{test(password) ? '✓' : ''}</span>{label}</li>)}<li className={password && password === confirmation ? 'rule-passed' : ''}><span aria-hidden="true">{password && password === confirmation ? '✓' : ''}</span>Both passwords match</li></ul>
          <p className="reference-error setup-error" role="alert">{error}</p>
          <button className="reference-submit" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
        </form>
      </>}
    </section>
  </main>
}

export default ResetPassword
