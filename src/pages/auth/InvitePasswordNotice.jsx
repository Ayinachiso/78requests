import { Brand } from '../../components/Brand.jsx'

function InvitePasswordNotice({ email, onReset, onBack }) {
  return <main className="auth-recovery-shell">
    <Brand className="auth-recovery-brand" />
    <section className="auth-recovery-card auth-reset-card" aria-labelledby="invite-notice-title">
      <span className="auth-recovery-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m5 8 11 9 11-9M6 8h20v16H6z" /></svg></span>
      <h1 id="invite-notice-title">Check your email</h1>
      <p className="auth-subtitle">We’ve sent a password reset link to <strong>{email}</strong>. Reset your password to finish signing in.</p>
      <button className="reference-submit" type="button" onClick={onReset}>Reset</button>
      <p className="auth-demo-note">Demo: select Reset to open the page from your invitation email.</p>
      <button className="auth-secondary-link" type="button" onClick={onBack}>Back to sign in</button>
    </section>
  </main>
}

export default InvitePasswordNotice
