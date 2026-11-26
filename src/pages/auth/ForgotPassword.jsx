import { useState } from 'react'
import { Brand } from '../../components/Brand.jsx'

function ForgotPassword({ initialEmail = '', onBack, onContinue }) {
  const [email, setEmail] = useState(initialEmail)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  function submit(event) {
    event.preventDefault()
    setError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid work email address.')
      return
    }
    if (!email.trim().toLowerCase().endsWith('@bank78.co')) {
      setError('Enter your Bank 78 email address.')
      return
    }
    // Demo-only: no reset endpoint exists yet, so always show the designed confirmation state.
    setSent(true)
  }

  return <main className="auth-recovery-shell">
    <Brand className="auth-recovery-brand" />
    <section className="auth-recovery-card" aria-labelledby="forgot-title">
      {sent ? <>
        <span className="auth-recovery-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m5 8 11 9 11-9M6 8h20v16H6z" /></svg></span>
        <h1 id="forgot-title">Check your email</h1>
        <p className="auth-subtitle">If <strong>{email}</strong> has an account, a reset link is on its way. It works for 30 minutes.</p>
        <button className="reference-submit" type="button" onClick={() => onContinue(email.trim())}>Open the reset link</button>
        <p className="auth-demo-note">Demo: this opens the page the email link would take you to.</p>
      </> : <>
        <h1 id="forgot-title">Forgot your password?</h1>
        <p className="auth-subtitle">Enter your Bank 78 email and we’ll send you a link to choose a new one.</p>
        <form className="reference-form" onSubmit={submit} noValidate>
            <label className="reference-label" htmlFor="reset-email">Company email</label>
            <input className="reference-input" id="reset-email" type="email" autoComplete="email" autoFocus placeholder="name@company.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            <p className="reference-error" role="alert">{error}</p>
            <button className="reference-submit" type="submit">Send reset link <span aria-hidden="true">→</span></button>
        </form>
      </>}
      <button className="auth-secondary-link" type="button" onClick={onBack}>Back to sign in</button>
    </section>
  </main>
}

export default ForgotPassword
