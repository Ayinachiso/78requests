import { useCallback, useEffect, useState } from 'react'
import ProcurementLayout from './components/ProcurementLayout.jsx'
// The Super Admin tour is paused; its component and steps remain available for later.
import { normalizeRoute, productRole, routeHash } from './data/productNavigation.js'
import OverviewPage from './pages/superadmin_dashboard/OverviewPage.jsx'
import UsersPage from './pages/superadmin_dashboard/UsersPage.jsx'
import InviteTeamMemberDialog from './pages/superadmin_dashboard/InviteTeamMemberDialog.jsx'
import BulkInviteDialog from './pages/superadmin_dashboard/BulkInviteDialog.jsx'
import RolesPage from './pages/superadmin_dashboard/RolesPage.jsx'
import AuditLogPage from './pages/superadmin_dashboard/AuditLogPage.jsx'
import RequestsPage from './pages/superadmin_dashboard/RequestsPage.jsx'
import SettingsPage from './pages/superadmin_dashboard/SettingsPage.jsx'
import AdminHomePage from './pages/admin_dashboard/OverviewPage.jsx'
import EmployeeHomePage from './pages/employee/EmployeeHomePage.jsx'
import EmployeeRequestsPage from './pages/employee/EmployeeRequestsPage.jsx'
import MakeRequestPage from './pages/employee/MakeRequestPage.jsx'
import RequestDetailPage from './pages/employee/RequestDetailPage.jsx'
import RequestDetailPanel from './components/RequestDetailPanel.jsx'
import ReceiptPage from './pages/employee/ReceiptPage.jsx'
import EmployeeUpdatesPage from './pages/employee/UpdatesPage.jsx'
import ApproverHomePage from './pages/approver/ApproverHomePage.jsx'
import ApprovalsPage from './pages/approver/ApprovalsPage.jsx'
import ReviewRequestPage from './pages/approver/ReviewRequestPage.jsx'
import MyRequestsPage from './pages/approver/MyRequestsPage.jsx'
import ApproverUpdatesPage from './pages/approver/UpdatesPage.jsx'
import FinanceHomePage from './pages/finance/FinanceHomePage.jsx'
import PaymentsPage from './pages/finance/PaymentsPage.jsx'
import PayOutPage from './pages/finance/PayOutPage.jsx'
import AfterPaymentPage from './pages/finance/AfterPaymentPage.jsx'
import PaymentBreakdownPage from './pages/finance/PaymentBreakdownPage.jsx'
import OwnRequestsPage from './pages/finance/OwnRequestsPage.jsx'
import FinanceUpdatesPage from './pages/finance/UpdatesPage.jsx'
import ReceiptCheckPage from './pages/finance/ReceiptCheckPage.jsx'
import Login from './pages/auth/Login.jsx'
import SetupIntro from './pages/auth/SetupIntro.jsx'
import AccountSetup from './pages/auth/AccountSetup.jsx'
import AcceptInvitation from './pages/auth/AcceptInvitation.jsx'
import ForgotPassword from './pages/auth/ForgotPassword.jsx'
import ResetPassword from './pages/auth/ResetPassword.jsx'
import TwoStepChallenge from './pages/auth/TwoStepChallenge.jsx'
import TwoStepSetup from './pages/auth/TwoStepSetup.jsx'
import { getSession, signOut } from './services/authApi.js'
import { getAccessToken, isApiConfigured } from './services/apiClient.js'
import PurchaseOrdersPage from './pages/procurement/PurchaseOrdersPage.jsx'
import UpdatesPage from './pages/shared/UpdatesPage.jsx'
import './styles/auth.css'

function App() {
  const [route, setRoute] = useState(() => normalizeRoute(window.location.hash || '#/auth/sign-in'))
  const [message, setMessage] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [requestPanelOpen, setRequestPanelOpen] = useState(false)
  const [requestDetailPanelOpen, setRequestDetailPanelOpen] = useState(false)
  const [financeOverlayReturnPage, setFinanceOverlayReturnPage] = useState('')
  const [invitePanelOpen, setInvitePanelOpen] = useState(false)
  const [bulkInvitePanelOpen, setBulkInvitePanelOpen] = useState(false)
  const [directoryRefreshKey, setDirectoryRefreshKey] = useState(0)
  const [authVariant, setAuthVariant] = useState(() => route.role === 'employee' ? 'employee' : 'admin')
  const [authTargetRole, setAuthTargetRole] = useState(() => route.role === 'auth' ? 'superadmin' : route.role)
  const [authStep, setAuthStep] = useState('login')
  const [setupAccount, setSetupAccount] = useState(null)
  const [mfaChallenge, setMfaChallenge] = useState(null)
  const [signedInEmail, setSignedInEmail] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [selectedRequestId, setSelectedRequestId] = useState('')
  const [selectedFinancePayment, setSelectedFinancePayment] = useState(null)
  const [invitationPath, setInvitationPath] = useState(() => window.location.pathname.replace(/\/$/, '').endsWith('/accept-invitation'))
  const [passwordResetLink, setPasswordResetLink] = useState(() => window.location.pathname.replace(/\/$/, '').endsWith('/reset-password'))

  const navigate = useCallback((role, page) => {
    if (page === undefined) { page = role; role = 'superadmin' }
    if (page === 'request-detail') {
      setRequestPanelOpen(false)
      setRequestDetailPanelOpen(true)
      return
    }
    setRequestDetailPanelOpen(false)
    const next = { role, page }
    setRoute(next)
    window.location.hash = routeHash(role, page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const sync = () => { setRoute(normalizeRoute(window.location.hash)); setRequestDetailPanelOpen(false) }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    const expireSession = () => {
      setSignedInEmail('')
      setCurrentUser(null)
      setSetupAccount(null)
      setRequestPanelOpen(false)
      setRequestDetailPanelOpen(false)
      setInvitePanelOpen(false)
      setBulkInvitePanelOpen(false)
      setAuthStep('login')
      navigate('auth', 'sign-in')
    }
    window.addEventListener('78requests:unauthorized', expireSession)
    return () => window.removeEventListener('78requests:unauthorized', expireSession)
  }, [navigate])

  useEffect(() => {
    if (!message) return undefined
    const id = window.setTimeout(() => setMessage(''), 3500)
    return () => window.clearTimeout(id)
  }, [message])

  useEffect(() => {
    if (route.role !== 'auth' || invitationPath) return undefined
    let active = true
    getSession().then((user) => {
      if (!active || !user?.email) return
      const nextRole = productRole(user.roles || user.role, user.permissions)
      setSignedInEmail(user.email)
      setCurrentUser(user)
      setAuthTargetRole(nextRole)
      if (normalizeRoute(window.location.hash).role === 'auth' && !['forgot-password', 'reset-password'].includes(normalizeRoute(window.location.hash).page)) {
        navigate(nextRole, nextRole === 'superadmin' ? 'overview' : 'home')
      }
    })
    return () => { active = false }
  }, [invitationPath, navigate, route.role])

  const adminNavigate = (page) => {
    if (page === 'make-request') {
      setRequestDetailPanelOpen(false)
      setRequestPanelOpen(true)
      return
    }
    setRequestPanelOpen(false)
    navigate('superadmin', page)
  }
  const requestInvite = () => setInvitePanelOpen(true)
  const roleNavigate = (role, page) => {
    if (page === 'make-request') {
      setRequestDetailPanelOpen(false)
      setRequestPanelOpen(true)
      return
    }
    setRequestPanelOpen(false)
    const financeOverlays = ['pay-out', 'receipt-check', 'after-payment']
    let destination = page
    if (role === 'finance' && route.role === 'finance' && financeOverlays.includes(route.page) && page === 'home') {
      destination = financeOverlayReturnPage || 'home'
      setFinanceOverlayReturnPage('')
    } else if (role === 'finance' && financeOverlays.includes(page)) {
      if (!financeOverlays.includes(route.page)) setFinanceOverlayReturnPage(route.page)
    } else if (role === 'finance') {
      setFinanceOverlayReturnPage('')
    }
    navigate(role, destination)
  }

  const enterWorkspace = (email, role, user = null) => {
    const nextRole = productRole(role, user?.permissions)
    setSignedInEmail(email)
    setCurrentUser(user)
    setAuthNotice('')
    setAuthTargetRole(nextRole)
    setSetupAccount(null)
    setAuthStep('login')
    navigate(nextRole, nextRole === 'superadmin' ? 'overview' : 'home')
  }
  const handleOpenAuth = async () => {
    setRequestPanelOpen(false)
    setInvitePanelOpen(false)
    setBulkInvitePanelOpen(false)
    setAuthVariant(route.role === 'employee' ? 'employee' : 'admin')
    setAuthTargetRole(route.role)
    if (signedInEmail) {
      try { await signOut() } catch { /* Continue to the sign-in screen if the API is unavailable. */ }
    }
    setSignedInEmail('')
    setCurrentUser(null)
    setAuthStep('login')
    setSetupAccount(null)
    navigate('auth', 'sign-in')
  }
  const handlePasswordChanged = async () => {
    setAuthNotice('Your password has been changed. Sign in with your new password.')
    await handleOpenAuth()
  }
  const handleSetupRequired = (account) => {
    setSetupAccount({ ...account, returnRole: authTargetRole })
    setAuthStep('intro')
    navigate('auth', 'sign-in')
  }
  const loginProps = {
    notice: authNotice,
    onForgotPassword: () => { setAuthStep('forgot'); navigate('auth', 'forgot-password') },
    onSetupRequired: handleSetupRequired,
    onTwoStepChallenge: (challenge) => { setMfaChallenge(challenge); setAuthStep('challenge') },
    onTwoStepSetupRequired: (account) => { setSetupAccount({ ...account, role: productRole(account.user?.roles, account.user?.permissions), returnRole: productRole(account.user?.roles, account.user?.permissions) }); setAuthStep('two-step-setup') },
    onSignedIn: (email, role, user) => enterWorkspace(email, role || authTargetRole, user),
  }
  const loginScreen = <Login key={`login-${route.role}-${authVariant}`} {...loginProps} variant={authVariant} />

  if (invitationPath) {
    return <AcceptInvitation onComplete={() => {
      window.history.replaceState(null, '', '/')
      setInvitationPath(false)
      navigate('auth', 'sign-in')
    }} />
  }

  if (passwordResetLink) {
    const params = new URLSearchParams(window.location.search)
    return <ResetPassword userId={params.get('uid')} token={params.get('token')} onComplete={() => {
      window.history.replaceState(null, '', '/')
      setPasswordResetLink(false)
      setAuthStep('login')
      navigate('auth', 'sign-in')
    }} />
  }

  if (isApiConfigured() && route.role !== 'auth' && !getAccessToken() && !signedInEmail) return loginScreen

  if (route.role === 'auth') {
    if (authStep === 'forgot') return <ForgotPassword onBack={() => { setAuthStep('login'); navigate('auth', 'sign-in') }} />
    if (authStep === 'challenge' && mfaChallenge) return <TwoStepChallenge challenge={mfaChallenge} onComplete={(email, result) => {
      setMfaChallenge(null)
      const role = productRole(result.user?.roles, result.user?.permissions)
      if (result.mustChangePassword) { setSetupAccount({ ...mfaChallenge, role, returnRole: role }); setAuthStep('intro'); return }
      if (result.requiresTwoStepSetup) { setSetupAccount({ email, user: result.user, role, returnRole: role }); setAuthStep('two-step-setup'); return }
      enterWorkspace(email, result.user?.roles, result.user)
    }} />
    if (authStep === 'two-step-setup' && setupAccount) return <TwoStepSetup account={setupAccount} onComplete={() => enterWorkspace(setupAccount.email, setupAccount.user?.roles || setupAccount.returnRole, setupAccount.user)} />
    if (setupAccount && authStep === 'intro') {
      return <SetupIntro role={setupAccount.role} onContinue={() => setAuthStep('password')} onBack={() => { setSetupAccount(null); setAuthStep('login') }} />
    }
    if (setupAccount && authStep === 'password') {
      return <AccountSetup account={setupAccount} onComplete={(account) => {
        if (account.reauthenticate) {
          setSetupAccount(null)
          setAuthStep('login')
          setAuthVariant(account.returnRole === 'employee' ? 'employee' : 'admin')
          setMessage('Password saved. Sign in with your new password to continue.')
          navigate('auth', 'sign-in')
          return
        }
        enterWorkspace(account.email, account.returnRole || account.role)
      }} />
    }
    return <Login {...loginProps} variant={authVariant} />
  }

  const roleProps = { onNavigate: roleNavigate, onSelectPayment: setSelectedFinancePayment, onSelectRequest: (request) => setSelectedRequestId(request?.id || request?.requestId || ''), selectedRequestId, currentUser }
  const pages = {
    admin: {
      home: <AdminHomePage onNavigate={roleNavigate} onInvite={requestInvite} currentUser={currentUser} refreshKey={directoryRefreshKey} />,
      approvals: <ApprovalsPage {...roleProps} role="admin" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="admin" />,
      people: <UsersPage scope="admin" />,
          workflow: <RolesPage scope="admin" onNavigate={(page) => navigate('admin', page)} />,
      updates: <UpdatesPage {...roleProps} role="admin" />,
      settings: <SettingsPage scope="admin" />,
    },
    superadmin: {
      // Wrap the callback so React's click event is not mistaken for a role name.
      overview: <OverviewPage onNavigate={adminNavigate} onInvite={requestInvite} currentUser={currentUser} refreshKey={directoryRefreshKey} />,
      users: <UsersPage onNavigate={adminNavigate} />,
      roles: <RolesPage onNavigate={adminNavigate} onInvite={requestInvite} />,
      requests: <RequestsPage onNavigate={adminNavigate} onSelectRequest={roleProps.onSelectRequest} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="superadmin" />,
      approvals: <ApprovalsPage {...roleProps} role="superadmin" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="superadmin" />,
      audit: <AuditLogPage onNavigate={adminNavigate} />,
      settings: <SettingsPage />,
    },
    employee: {
      home: <EmployeeHomePage {...roleProps} />,
      approvals: <ApprovalsPage {...roleProps} role="employee" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="employee" />,
      requests: <EmployeeRequestsPage {...roleProps} />,
      'make-request': <MakeRequestPage {...roleProps} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} />,
      updates: <EmployeeUpdatesPage {...roleProps} />,
    },
    approver: {
      home: <ApproverHomePage {...roleProps} />,
      approvals: <ApprovalsPage {...roleProps} role="approver" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="approver" />,
      'make-request': <MakeRequestPage {...roleProps} role="approver" />,
      'my-requests': <MyRequestsPage {...roleProps} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="approver" />,
      updates: <ApproverUpdatesPage {...roleProps} role="approver" />,
    },
    compliance: {
      home: <ApproverHomePage {...roleProps} role="compliance" />,
      approvals: <ApprovalsPage {...roleProps} role="compliance" />,
      audit: <AuditLogPage />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="compliance" returnPage="approvals" />,
      'make-request': <MakeRequestPage {...roleProps} role="compliance" />,
      'my-requests': <MyRequestsPage {...roleProps} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="compliance" />,
      updates: <ApproverUpdatesPage {...roleProps} role="compliance" />,
    },
    finance: {
      home: <FinanceHomePage {...roleProps} />,
      approvals: <ApprovalsPage {...roleProps} role="finance" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="finance" />,
      payments: <PaymentsPage {...roleProps} />,
      'pay-out': <PayOutPage {...roleProps} payment={selectedFinancePayment} />,
      'after-payment': <AfterPaymentPage {...roleProps} payment={selectedFinancePayment} />,
      breakdown: <PaymentBreakdownPage {...roleProps} />,
      'own-requests': <OwnRequestsPage {...roleProps} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="finance" />,
      updates: <FinanceUpdatesPage {...roleProps} />,
      'receipt-check': <ReceiptCheckPage {...roleProps} payment={selectedFinancePayment} />,
      'make-request': <MakeRequestPage {...roleProps} role="finance" />,
    },
    procurement: {
      approvals: <ApprovalsPage {...roleProps} role="procurement" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="procurement" />,
      'purchase-orders': <PurchaseOrdersPage />,
      updates: <UpdatesPage {...roleProps} role="procurement" />,
    },
  }
  const content = route.role === 'superadmin' && route.page === 'make-request'
    ? <><OverviewPage onNavigate={adminNavigate} onInvite={requestInvite} currentUser={currentUser} refreshKey={directoryRefreshKey} /><MakeRequestPage {...roleProps} role="superadmin" /></>
    : ['superadmin', 'admin', 'procurement'].includes(route.role) && route.page === 'review-request'
    ? <>{route.role === 'superadmin' ? pages.superadmin.overview : route.role === 'admin' ? pages.admin.home : pages.procurement['purchase-orders']}<ReviewRequestPage {...roleProps} requestId={selectedRequestId} role={route.role} returnPage="approvals" /></>
    : route.role === 'finance' && ['pay-out','receipt-check','after-payment','make-request'].includes(route.page)
    ? <>{(route.page === 'make-request' ? pages.finance.home : pages.finance[financeOverlayReturnPage] || pages.finance.home)}{route.page==='pay-out'?<PayOutPage {...roleProps} payment={selectedFinancePayment} />:route.page==='receipt-check'?<ReceiptCheckPage {...roleProps} payment={selectedFinancePayment} />:route.page==='after-payment'?<AfterPaymentPage {...roleProps} payment={selectedFinancePayment} />:<MakeRequestPage {...roleProps} role="finance" />}</>
    : route.role === 'employee' && route.page === 'make-request'
    ? <><EmployeeHomePage {...roleProps} /><MakeRequestPage {...roleProps} /></>
    : route.role === 'approver' && route.page === 'review-request'
      ? <><ApproverHomePage {...roleProps} /><ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="approver" /></>
      : route.role === 'finance' && route.page === 'review-request'
        ? <>{pages.finance.approvals}<ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="finance" returnPage="approvals" /></>
      : route.role === 'compliance' && route.page === 'review-request'
        ? <>{pages.compliance.approvals}<ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="compliance" returnPage="approvals" /></>
      : route.role === 'approver' && route.page === 'make-request'
        ? <><ApproverHomePage {...roleProps} /><MakeRequestPage {...roleProps} role="approver" /></>
        : route.role === 'compliance' && route.page === 'make-request'
          ? <><ApproverHomePage {...roleProps} role="compliance" /><MakeRequestPage {...roleProps} role="compliance" /></>
        : pages[route.role]?.[route.page] || pages.superadmin.overview

  return <>
    <ProcurementLayout
      role={route.role}
      currentUser={currentUser}
      onSelectRequest={roleProps.onSelectRequest}
      activePage={route.page}
      onNavigate={navigate}
      onSelectPayment={roleProps.onSelectPayment}
      onOpenAuth={handleOpenAuth}
      onCurrentUserUpdated={setCurrentUser}
      onPasswordChanged={handlePasswordChanged}
      onNotify={setMessage}
    >{content}</ProcurementLayout>
    {requestPanelOpen && <MakeRequestPage {...roleProps} role={route.role} onClose={() => setRequestPanelOpen(false)} />}
    {requestDetailPanelOpen && <RequestDetailPanel key={selectedRequestId} requestId={selectedRequestId} role={route.role} currentUser={currentUser} onClose={() => setRequestDetailPanelOpen(false)} onNavigate={roleNavigate} />}
    {invitePanelOpen && <InviteTeamMemberDialog
      onClose={() => setInvitePanelOpen(false)}
      onBulkUpload={() => { setInvitePanelOpen(false); setBulkInvitePanelOpen(true) }}
      onComplete={(result) => {
        setInvitePanelOpen(false)
        setDirectoryRefreshKey((key) => key + 1)
        setMessage(result.emailSent ? `Invitation sent to ${result.email}.` : 'The account was created, but the email could not be sent. Use Resend invitation after email is configured.')
      }}
    />}
    {bulkInvitePanelOpen && <BulkInviteDialog
      onClose={() => setBulkInvitePanelOpen(false)}
      onComplete={(result) => {
        setDirectoryRefreshKey((key) => key + 1)
        setMessage(`${result.invited || 0} people invited from the CSV.`)
      }}
    />}
    {message && <div role="status" aria-live="polite" style={{ position:'fixed', zIndex:30, right:16, bottom:'max(16px,env(safe-area-inset-bottom))', maxWidth:'min(420px,calc(100vw - 32px))', padding:'13px 16px', borderRadius:15, background:'#141414', color:'#fff', boxShadow:'0 18px 50px rgba(0,0,0,.22)', font:'500 12px/1.5 Inter,sans-serif' }}>{message}</div>}
  </>
}

export default App
