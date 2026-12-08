import { useEffect, useState } from 'react'
import { Brand } from '../../components/Brand.jsx'
import { beginTwoStepSetup, verifyTwoStepSetup } from '../../services/authApi.js'

function TwoStepSetup({ account, onComplete }) {
  const [enrollment, setEnrollment] = useState(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    beginTwoStepSetup({ email: account.email, setupToken: account.setupToken })
      .then((result) => { if (active) setEnrollment(result) })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not start two-step setup.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [account.email, account.setupToken])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.')
      return
    }
    setBusy(true)
    try {
      await verifyTwoStepSetup({ code })
      onComplete(account.email)
    } catch (requestError) {
      setError(requestError.message || 'That code could not be verified. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="setup-shell two-step-shell">
      <div className="setup-content two-step-content">
        <Brand className="setup-brand" />
        <section className="setup-card two-step-card" aria-labelledby="two-step-title">
          <h1 id="two-step-title">Turn on two-step verification</h1>
          <p className="setup-description">Add this account to an authenticator app, then enter the 6-digit code it shows.</p>
          {loading ? <div className="qr-placeholder" role="status">Preparing your secure setup…</div> : null}
          {!loading && enrollment?.sharedKey ? <div className="secret-key"><span>Enter this setup key in your authenticator app</span><code>{enrollment.sharedKey}</code><a href={enrollment.authenticatorUri}>Open authenticator app</a></div> : null}
          <form className="setup-form mfa-form" onSubmit={handleSubmit} noValidate>
            <label className="reference-label" htmlFor="setup-code">6-digit code</label>
            <input className="reference-input mfa-code-input" id="setup-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="0 0 0 0 0 0" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} disabled={busy || loading || !enrollment} />
            <p className="reference-error setup-error" role="alert">{error}</p>
            <button className="reference-submit setup-submit" type="submit" disabled={busy || loading || !enrollment}>{busy ? 'Verifying…' : 'Verify and continue'}</button>
          </form>
        </section>
      </div>
    </main>
  )
}

export default TwoStepSetup
