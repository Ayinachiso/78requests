import { useState } from 'react'
import { Brand } from '../../components/Brand.jsx'
import { requestPasswordReset } from '../../services/authApi.js'

function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try { await requestPasswordReset(email); setSent(true) }
    catch (requestError) { setError(requestError.message || 'Could not request a password reset.'); }
    finally { setBusy(false) }
  }

  return <main className="auth-recovery-shell">
    <Brand className="auth-recovery-brand" />
    <section className="auth-recovery-card" aria-labelledby="forgot-title">
      {sent ? <>
        <span className="auth-recovery-icon" aria-hidden="true">➤</span>
        <h1 id="forgot-title">Check your email</h1>
        <p className="auth-subtitle">If {email} has an active account, a reset link is on its way. For local testing, open Mailpit at <a href="http://localhost:8025" target="_blank" rel="noreferrer">localhost:8025</a>.</p>
        <button className="auth-secondary-link" type="button" onClick={onBack}>Back to sign in</button>
      </> : <>
        <h1 id="forgot-title">Forgot your password?</h1>
        <p className="auth-subtitle">Enter your Bank 78 email and we’ll send you a link to choose a new one.</p>
        <form className="reference-form" onSubmit={submit}>
          <label className="reference-label" htmlFor="forgot-email">Company email</label>
          <input className="reference-input" id="forgot-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          {error && <p className="reference-error" role="alert">{error}</p>}
          <button className="reference-submit" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
        <button className="auth-secondary-link" type="button" onClick={onBack}>Back to sign in</button>
      </>}
    </section>
  </main>
}

export default ForgotPassword
