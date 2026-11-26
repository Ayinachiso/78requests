import { useEffect, useState } from 'react'
import { signIn } from '../../services/authApi.js'
import { Brand } from '../../components/Brand.jsx'
import PasswordEye from '../../components/PasswordEye.jsx'
import authTeamOne from '../../assets/images/auth-team.jpg'
import authTeamTwo from '../../assets/images/auth-team-2.jpg'

export function PromoPanel() {
  const [slide, setSlide] = useState(0)
  const slides = [
    { image: authTeamOne, first: 'Approved', second: 'On its way', title: 'Every purchase request,', highlight: 'in one place', description: 'Submit, track and approve spending without chasing emails or paper.' },
    { image: authTeamTwo, first: 'Request sent', second: 'Paid', title: 'Approvals that', highlight: 'follow your rules', description: 'Each request goes to the right people in order, based on category and amount.' },
    { image: authTeamOne, first: 'Approved', second: 'On its way', title: 'A record of', highlight: 'every action', description: 'Who approved, who paid and who changed access, all kept in the audit log.' },
  ]
  const current = slides[slide]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => setSlide((currentSlide) => (currentSlide + 1) % slides.length), 5000)
    return () => window.clearInterval(timer)
  }, [slides.length])

  return (
    <aside className="auth-promo" aria-label="78 Requests procurement workspace">
      <img className="promo-photo" src={current.image} alt="Colleagues reviewing a purchase request together" />
      <span className="promo-status promo-status-top">{current.first}</span>
      <span className="promo-status promo-status-side">{current.second}</span>
      <div className="promo-shade" />
      <div className="promo-content">
        <h2>{current.title} <em>{current.highlight}</em></h2>
        <p>{current.description}</p>
        <div className="promo-dots" aria-label="Choose a featured image">
          {slides.map((item, index) => (
            <button key={index} type="button" aria-label={`Show image ${index + 1}`} aria-pressed={slide === index} onClick={() => setSlide(index)} />
          ))}
        </div>
      </div>
    </aside>
  )
}

function Login({ onSetupRequired, onInvitePasswordReset, onTwoStepRequired, onSignedIn, onForgotPassword, variant = 'admin' }) {
  const isEmployee = variant === 'employee'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    const normalizedEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid work email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }

    setBusy(true)
    try {
      const result = await signIn(normalizedEmail, password)
      if (result.requiresAccountSetup || result.requiresPasswordSetup) {
        onSetupRequired({ email: normalizedEmail, temporaryPassword: password, setupToken: result.setupToken, role: variant })
      } else if (result.requiresInvitePasswordReset) {
        onInvitePasswordReset?.({ email: normalizedEmail, role: result.role })
      } else if (result.requiresTwoStepVerification) {
        onTwoStepRequired({ email: normalizedEmail, challengeToken: result.challengeToken, role: variant })
      } else {
        onSignedIn(normalizedEmail, result.user?.roles?.[0])
      }
    } catch (submitError) {
      setError(submitError.message || 'We could not sign you in. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleForgotPassword() {
    setError('')
    const normalizedEmail = email.trim()
    onForgotPassword?.(normalizedEmail)
  }

  return (
    <main className="auth-shell auth-shell-split">
      <div className="auth-left">
        <Brand />
        <section className="signin-panel" aria-labelledby="signin-title">
          <h1 id="signin-title">Sign in</h1>
          <p className="auth-subtitle">Use one of the demo emails below and any password to open a dashboard.</p>
          <p className="auth-demo-accounts">Preview access: superadmin@company.com (Super Admin) · admin@company.com (Admin) · employee@company.com · approver@company.com · finance@company.com (any password)</p>
          <form className="reference-form signin-form" onSubmit={handleSubmit} noValidate>
            <label className="reference-label" htmlFor="email">Company email</label>
            <input className="reference-input" id="email" type="email" autoComplete="username" autoFocus placeholder="name@company.com" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />

            <label className="reference-label password-caption" htmlFor="password">Password</label>
            <div className="reference-password">
              <input className="reference-input" id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} />
              <button className="reference-eye" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} disabled={busy}><PasswordEye visible={showPassword} /></button>
            </div>
            <button className="password-forgot" type="button" onClick={handleForgotPassword} disabled={busy}>Forgot password?</button>
            <p className="reference-error" role="alert">{error}</p>
            <button className="reference-submit signin-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Continue'}</button>
          </form>
          <p className="reference-help">{isEmployee ? 'No invitation yet? Ask your admin.' : "Don't have them yet? Ask IT."}</p>
        </section>
      </div>
      <PromoPanel />
    </main>
  )
}

export default Login
