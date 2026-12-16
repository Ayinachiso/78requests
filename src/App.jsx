import { useCallback, useEffect, useState } from 'react'
import ProcurementLayout from './components/ProcurementLayout.jsx'
// The Super Admin tour is paused; its component and steps remain available for later.
import { canAccessDashboardPage, dashboardHome, normalizeRoute, productRole, routeHash } from './data/productNavigation.js'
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
import ApproverHomePage from './pages/approver/ApproverHomePage.jsx'
import ApprovalsPage from './pages/approver/ApprovalsPage.jsx'
import ReviewRequestPage from './pages/approver/ReviewRequestPage.jsx'
import MyRequestsPage from './pages/approver/MyRequestsPage.jsx'
import FinanceHomePage from './pages/finance/FinanceHomePage.jsx'
import PaymentsPage from './pages/finance/PaymentsPage.jsx'
import PayOutPage from './pages/finance/PayOutPage.jsx'
import AfterPaymentPage from './pages/finance/AfterPaymentPage.jsx'
import PaymentBreakdownPage from './pages/finance/PaymentBreakdownPage.jsx'
import OwnRequestsPage from './pages/finance/OwnRequestsPage.jsx'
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
import { getAccessToken, isApiConfigured, restoreSession, startActiveSessionRefresh } from './services/apiClient.js'
import CompliancePage from './pages/compliance/CompliancePage.jsx'
import ComplianceTeamPage from './pages/compliance/ComplianceTeamPage.jsx'
import FlaggedToMePage from './pages/superadmin_dashboard/FlaggedToMePage.jsx'
import HandoverPage from './pages/shared/HandoverPage.jsx'
import AccountSecurityPage from './pages/shared/AccountSecurityPage.jsx'
import FeedbackToast from './components/FeedbackToast.jsx'
import './styles/auth.css'
import './styles/feedback-spacing.css'

function App() {
  const [route, setRoute] = useState(() => normalizeRoute(window.location.hash || '#/auth/sign-in'))
  const [message, setMessage] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [requestPanelOpen, setRequestPanelOpen] = useState(false)
  const [requestDetailPanelOpen, setRequestDetailPanelOpen] = useState(false)
  const [financeOverlayReturnPage, setFinanceOverlayReturnPage] = useState('')
  const [superAdminFinanceReturnPage, setSuperAdminFinanceReturnPage] = useState('finance')
  const [superAdminFinanceDetailMode, setSuperAdminFinanceDetailMode] = useState('pay-out')
  const [invitePanelOpen, setInvitePanelOpen] = useState(false)
  const [inviteDefaults, setInviteDefaults] = useState(null)
  const [bulkInvitePanelOpen, setBulkInvitePanelOpen] = useState(false)
  const [rolesInitialTab, setRolesInitialTab] = useState('Organisation')
  const [directoryRefreshKey, setDirectoryRefreshKey] = useState(0)
  const [requestRefreshKey, setRequestRefreshKey] = useState(0)
  const [financeRefreshKey, setFinanceRefreshKey] = useState(0)
  const [authVariant, setAuthVariant] = useState(() => route.role === 'employee' ? 'employee' : 'admin')
  const [authTargetRole, setAuthTargetRole] = useState(() => route.role === 'auth' ? 'superadmin' : route.role)
  const [authStep, setAuthStep] = useState('login')
  const [setupAccount, setSetupAccount] = useState(null)
  const [mfaChallenge, setMfaChallenge] = useState(null)
  const [signedInEmail, setSignedInEmail] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [sessionReady, setSessionReady] = useState(() => {
    const path = window.location.pathname.replace(/\/$/, '')
    return !isApiConfigured() || path.endsWith('/accept-invitation') || path.endsWith('/reset-password')
  })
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

  const updateCurrentUser = useCallback(async (user) => {
    setCurrentUser(user)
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
    let active = true
    const stopRefreshMonitor = startActiveSessionRefresh()
    const initialRoute = normalizeRoute(window.location.hash || '#/auth/sign-in')
    const isAuthUtilityPage = initialRoute.role === 'auth'
      && ['forgot-password', 'reset-password'].includes(initialRoute.page)

    if (!isApiConfigured() || invitationPath || passwordResetLink) {
      return () => {
        active = false
        stopRefreshMonitor()
      }
    }

    async function restoreWorkspace() {
      try {
        const refreshed = await restoreSession()
        if (!active) return
        if (!refreshed) {
          if (initialRoute.role !== 'auth' && !isAuthUtilityPage) navigate('auth', 'sign-in')
          return
        }

        const user = await getSession()
        if (!active) return
        if (!user?.email) {
          if (initialRoute.role !== 'auth' && !isAuthUtilityPage) navigate('auth', 'sign-in')
          return
        }

        const nextRole = productRole(user.roles?.length ? user.roles : user.role, user.permissions, user.canApprove)
        setSignedInEmail(user.email)
        setCurrentUser(user)
        setAuthTargetRole(nextRole)

        if (user.mustChangePassword) {
          setSetupAccount({ email: user.email, user, role: nextRole, returnRole: nextRole })
          setAuthStep('intro')
          navigate('auth', 'sign-in')
          return
        }
        if (user.twoFactorRequired && !user.twoFactorEnabled) {
          setSetupAccount({ email: user.email, user, role: nextRole, returnRole: nextRole })
          setAuthStep('two-step-setup')
          navigate('auth', 'sign-in')
          return
        }
        if (!isAuthUtilityPage && initialRoute.role === 'auth') {
          navigate(nextRole, nextRole === 'superadmin' ? 'overview' : 'home')
        }
      } finally {
        if (active) setSessionReady(true)
      }
    }

    void restoreWorkspace()
    return () => {
      active = false
      stopRefreshMonitor()
    }
  }, [invitationPath, navigate, passwordResetLink])

  useEffect(() => {
    if (!currentUser || route.role === 'auth') return
    const userRole = productRole(currentUser.roles?.length ? currentUser.roles : currentUser.role, currentUser.permissions, currentUser.canApprove)
    const canOpenSuperAdminArea = userRole === 'superadmin'
    if ((route.role !== 'superadmin' || canOpenSuperAdminArea) && canAccessDashboardPage(route.role, route.page, currentUser.permissions, currentUser.canApprove)) return
    navigate(userRole, dashboardHome(userRole))
  }, [currentUser, navigate, route.page, route.role])

  // A delegation can change the permissions included in /me without requiring
  // the receiving approver to sign out. Refresh those permissions when they
  // return to the app so their dashboard and route access stay in sync.
  useEffect(() => {
    if (!currentUser?.id || route.role === 'auth' || !isApiConfigured()) return undefined
    let active = true
    const refreshPermissions = async () => {
      if (document.visibilityState !== 'visible') return
      const freshUser = await getSession()
      if (!active || !freshUser?.email) return
      setCurrentUser(freshUser)
      const freshRole = productRole(freshUser.roles?.length ? freshUser.roles : freshUser.role, freshUser.permissions, freshUser.canApprove)
      if (freshRole !== route.role) navigate(freshRole, dashboardHome(freshRole))
    }
    window.addEventListener('focus', refreshPermissions)
    document.addEventListener('visibilitychange', refreshPermissions)
    return () => {
      active = false
      window.removeEventListener('focus', refreshPermissions)
      document.removeEventListener('visibilitychange', refreshPermissions)
    }
  }, [currentUser?.id, navigate, route.role])

  const adminNavigate = (page, rolesTab) => {
    if (page === 'make-request') {
      setRequestDetailPanelOpen(false)
      setRequestPanelOpen(true)
      return
    }
    if (page === 'roles') setRolesInitialTab(rolesTab || 'Organisation')
    setRequestPanelOpen(false)
    navigate('superadmin', page)
  }
  const requestInvite = (defaults = null) => {
    setInviteDefaults(defaults)
    setInvitePanelOpen(true)
  }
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

  const superAdminFinanceNavigate = (_role, page) => {
    const detailPages = ['pay-out', 'receipt-check', 'after-payment']
    if (page === 'home') {
      navigate('superadmin', route.page === 'finance-detail' ? superAdminFinanceReturnPage : 'finance')
      return
    }
    if (detailPages.includes(page)) {
      if (route.page !== 'finance-detail') setSuperAdminFinanceReturnPage(route.page.startsWith('finance-') ? route.page : 'finance')
      setSuperAdminFinanceDetailMode(page)
      navigate('superadmin', 'finance-detail')
      return
    }
    const destination = page === 'payments' ? 'finance-payments' : page === 'breakdown' ? 'finance-breakdown' : page
    navigate('superadmin', destination)
  }

  useEffect(() => {
    if (route.role !== 'superadmin' || !['finance', 'finance-payments', 'finance-breakdown', 'finance-detail'].includes(route.page)) return
    if (currentUser && !currentUser.permissions?.includes('finance_access')) navigate('superadmin', 'overview')
  }, [currentUser, navigate, route.page, route.role])

  const enterWorkspace = async (email, role, user = null) => {
    const nextRole = productRole(user?.roles?.length ? user.roles : role, user?.permissions, user?.canApprove)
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
    onTwoStepSetupRequired: (account) => { const role = productRole(account.user?.roles?.length ? account.user.roles : account.user?.role, account.user?.permissions, account.user?.canApprove); setSetupAccount({ ...account, role, returnRole: role }); setAuthStep('two-step-setup') },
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

  if (!sessionReady && isApiConfigured()) {
    return <main className="session-restore" role="status" aria-live="polite">Restoring your session…</main>
  }

  if (isApiConfigured() && route.role !== 'auth' && !getAccessToken() && !signedInEmail) return loginScreen

  if (route.role === 'auth') {
    if (authStep === 'forgot') return <ForgotPassword onBack={() => { setAuthStep('login'); navigate('auth', 'sign-in') }} />
    if (authStep === 'challenge' && mfaChallenge) return <TwoStepChallenge challenge={mfaChallenge} onComplete={(email, result) => {
      setMfaChallenge(null)
      const role = productRole(result.user?.roles, result.user?.permissions, result.user?.canApprove)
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
        enterWorkspace(account.email, account.returnRole || account.role, account.user)
      }} />
    }
    return <Login {...loginProps} variant={authVariant} />
  }

  const roleProps = { onNavigate: roleNavigate, onSelectPayment: setSelectedFinancePayment, onSelectRequest: (request) => setSelectedRequestId(request?.id || request?.requestId || ''), selectedRequestId, currentUser, requestRefreshKey, onFinanceMutation: () => setFinanceRefreshKey((key) => key + 1), financeRefreshKey }
  const pages = {
    admin: {
      home: <AdminHomePage onNavigate={roleNavigate} onInvite={requestInvite} currentUser={currentUser} refreshKey={directoryRefreshKey} />,
      audit: <AuditLogPage currentUser={currentUser} scope="personal" />,
      'my-requests': <MyRequestsPage {...roleProps} role="admin" />,
      'make-request': <MakeRequestPage {...roleProps} role="admin" />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="admin" />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role="admin" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="admin" />,
      users: <UsersPage scope="admin" currentUser={currentUser} />,
      workflow: <RolesPage scope="admin" currentUser={currentUser} onNavigate={(page) => navigate('admin', page)} />,
      settings: <SettingsPage scope="admin" currentUser={currentUser} />,
      'account-security': <AccountSecurityPage currentUser={currentUser} onCurrentUserUpdated={updateCurrentUser} />,
    },
    superadmin: {
      // Wrap the callback so React's click event is not mistaken for a role name.
      overview: <OverviewPage onNavigate={adminNavigate} onInvite={requestInvite} currentUser={currentUser} refreshKey={directoryRefreshKey} />,
      users: <UsersPage onNavigate={adminNavigate} currentUser={currentUser} />,
      roles: <RolesPage initialTab={rolesInitialTab} onNavigate={adminNavigate} onInvite={requestInvite} currentUser={currentUser} />,
      requests: <RequestsPage onNavigate={adminNavigate} onSelectRequest={roleProps.onSelectRequest} currentUser={currentUser} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="superadmin" />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role="superadmin" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="superadmin" />,
      audit: <AuditLogPage onNavigate={adminNavigate} currentUser={currentUser} scope="superadmin" />,
      flagged: <FlaggedToMePage currentUser={currentUser} />,
      finance: <FinanceHomePage {...roleProps} onNavigate={superAdminFinanceNavigate} readOnly refreshKey={financeRefreshKey} />,
      'finance-payments': <PaymentsPage {...roleProps} onNavigate={superAdminFinanceNavigate} readOnly refreshKey={financeRefreshKey} />,
      'finance-breakdown': <PaymentBreakdownPage {...roleProps} onNavigate={superAdminFinanceNavigate} refreshKey={financeRefreshKey} />,
      settings: <SettingsPage currentUser={currentUser} />,
      'account-security': <AccountSecurityPage currentUser={currentUser} onCurrentUserUpdated={updateCurrentUser} />,
    },
    employee: {
      home: <EmployeeHomePage {...roleProps} refreshKey={requestRefreshKey} />,
      audit: <AuditLogPage currentUser={currentUser} scope="personal" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="employee" />,
      requests: <EmployeeRequestsPage {...roleProps} />,
      'make-request': <MakeRequestPage {...roleProps} />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role="employee" />,
      'account-security': <AccountSecurityPage currentUser={currentUser} onCurrentUserUpdated={updateCurrentUser} />,
    },
    approver: {
      home: <ApproverHomePage {...roleProps} />,
      audit: <AuditLogPage currentUser={currentUser} scope="personal" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="approver" />,
      'make-request': <MakeRequestPage {...roleProps} role="approver" />,
      'my-requests': <MyRequestsPage {...roleProps} role="approver" />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="approver" />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role="approver" />,
      'account-security': <AccountSecurityPage currentUser={currentUser} onCurrentUserUpdated={updateCurrentUser} />,
    },
    compliance: {
      home: currentUser?.permissions?.includes('full_audit')
        ? <CompliancePage key="compliance-home" {...roleProps} />
        : canAccessDashboardPage('compliance', 'approvals', currentUser?.permissions, currentUser?.canApprove)
          ? <ApproverHomePage {...roleProps} role="compliance" />
          : <EmployeeHomePage {...roleProps} role="compliance" />,
      compliance: <CompliancePage key="compliance" {...roleProps} />,
      'compliance-red-flags': <CompliancePage key="compliance-red-flags" {...roleProps} initialTab="Red flags" />,
      'compliance-reviews': <CompliancePage key="compliance-reviews" {...roleProps} initialTab="Reviews" />,
      'compliance-findings': <CompliancePage key="compliance-findings" {...roleProps} initialTab="Findings" />,
      'compliance-holds': <CompliancePage key="compliance-holds" {...roleProps} initialTab="Payment holds" />,
      'compliance-team': <ComplianceTeamPage currentUser={currentUser} />,
      audit: <AuditLogPage currentUser={currentUser} scope="compliance" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="compliance" returnPage="approvals" />,
      'make-request': <MakeRequestPage {...roleProps} role="compliance" />,
      'my-requests': <MyRequestsPage {...roleProps} role="compliance" />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="compliance" />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role="compliance" />,
      'account-security': <AccountSecurityPage currentUser={currentUser} onCurrentUserUpdated={updateCurrentUser} />,
    },
    finance: {
      home: <FinanceHomePage {...roleProps} refreshKey={financeRefreshKey} />,
      audit: <AuditLogPage currentUser={currentUser} scope="personal" />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="finance" />,
      payments: <PaymentsPage {...roleProps} refreshKey={financeRefreshKey} />,
      'pay-out': <PayOutPage {...roleProps} payment={selectedFinancePayment} />,
      'after-payment': <AfterPaymentPage {...roleProps} payment={selectedFinancePayment} />,
      breakdown: <PaymentBreakdownPage {...roleProps} refreshKey={financeRefreshKey} />,
      'own-requests': <OwnRequestsPage {...roleProps} refreshKey={requestRefreshKey} />,
      receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role="finance" />,
      'request-detail': <RequestDetailPage {...roleProps} requestId={selectedRequestId} role="finance" />,
      'receipt-check': <ReceiptCheckPage {...roleProps} payment={selectedFinancePayment} />,
      'make-request': <MakeRequestPage {...roleProps} role="finance" />,
      'account-security': <AccountSecurityPage currentUser={currentUser} onCurrentUserUpdated={updateCurrentUser} />,
    },
  }
  const permissionSet = new Set(Array.isArray(currentUser?.permissions) ? currentUser.permissions : [])
  const privilegedPages = {
    // The API scopes the same audit screen to the signed-in person's own
    // activity unless they have view_audit_logs or full_audit.
    audit: <AuditLogPage currentUser={currentUser} />,
    ...(permissionSet.has('read_all_records') && route.role !== 'superadmin' ? {
      'all-requests': <RequestsPage
        onNavigate={(page) => roleNavigate(route.role, page)}
        onSelectRequest={roleProps.onSelectRequest}
        currentUser={currentUser}
        refreshKey={requestRefreshKey}
        title="All requests"
        description="Requests across the organisation that your access allows you to review."
      />,
    } : {}),
    ...(permissionSet.has('upload_receipts') && !['employee', 'approver', 'compliance', 'finance'].includes(route.role) ? { receipt: <ReceiptPage {...roleProps} requestId={selectedRequestId} role={route.role} /> } : {}),
    ...(permissionSet.has('hr_access') ? { users: <UsersPage scope={route.role === 'superadmin' ? 'superadmin' : 'admin'} currentUser={currentUser} /> } : {}),
    ...(permissionSet.has('manage_roles') || permissionSet.has('configure_workflow') ? { workflow: <RolesPage scope={route.role === 'superadmin' ? 'superadmin' : 'admin'} currentUser={currentUser} onNavigate={(page) => navigate(route.role, page)} /> } : {}),
    ...(permissionSet.has('manage_settings') ? { settings: <SettingsPage scope={route.role === 'superadmin' ? 'superadmin' : 'admin'} currentUser={currentUser} /> } : {}),
    ...(permissionSet.has('view_audit_logs') ? { audit: <AuditLogPage currentUser={currentUser} scope={route.role === 'superadmin' ? 'superadmin' : 'personal'} /> } : {}),
    ...(permissionSet.has('full_audit') ? {
      compliance: <CompliancePage key="compliance" {...roleProps} />,
      'compliance-red-flags': <CompliancePage key="compliance-red-flags" {...roleProps} initialTab="Red flags" />,
      'compliance-team': <ComplianceTeamPage currentUser={currentUser} />,
    } : {}),
    ...(permissionSet.has('finance_access') && route.role !== 'superadmin' ? {
      payments: <PaymentsPage {...roleProps} refreshKey={financeRefreshKey} />,
      'pay-out': <PayOutPage {...roleProps} payment={selectedFinancePayment} />,
      'after-payment': <AfterPaymentPage {...roleProps} payment={selectedFinancePayment} />,
      breakdown: <PaymentBreakdownPage {...roleProps} refreshKey={financeRefreshKey} />,
      'receipt-check': <ReceiptCheckPage {...roleProps} payment={selectedFinancePayment} />,
    } : {}),
    ...(canAccessDashboardPage(route.role, 'approvals', currentUser?.permissions, currentUser?.canApprove) ? {
      approvals: <ApprovalsPage {...roleProps} role={route.role} />,
      'review-request': <ReviewRequestPage {...roleProps} requestId={selectedRequestId} role={route.role} />,
    } : {}),
  }
  const currentPages = { ...(pages[route.role] || {}), ...privilegedPages }
  const content = route.page === 'handover'
    ? <HandoverPage currentUser={currentUser} role={route.role} onOpenAuth={handleOpenAuth} onNavigate={roleNavigate} />
    : route.role === 'superadmin' && route.page === 'make-request'
    ? <><OverviewPage onNavigate={adminNavigate} onInvite={requestInvite} currentUser={currentUser} refreshKey={directoryRefreshKey} /><MakeRequestPage {...roleProps} role="superadmin" /></>
    : route.role === 'admin' && route.page === 'make-request'
    ? <>{pages.admin.home}<MakeRequestPage {...roleProps} role="admin" /></>
    : route.role === 'admin' && route.page === 'review-request'
    ? <>{pages.admin.home}<ReviewRequestPage {...roleProps} requestId={selectedRequestId} role="admin" returnPage="approvals" /></>
    : route.role === 'superadmin' && route.page === 'finance-detail'
      ? <>{pages.superadmin[superAdminFinanceReturnPage] || pages.superadmin.finance}<div className="superadmin-finance-detail-overlay">{superAdminFinanceDetailMode === 'receipt-check' ? <ReceiptCheckPage {...roleProps} onNavigate={superAdminFinanceNavigate} payment={selectedFinancePayment} readOnly /> : <PayOutPage {...roleProps} onNavigate={superAdminFinanceNavigate} payment={selectedFinancePayment} readOnly />}</div></>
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
        : currentPages[route.page] || pages[route.role]?.home || pages.superadmin.overview

  return <>
    <ProcurementLayout
      role={route.role}
      currentUser={currentUser}
      onSelectRequest={roleProps.onSelectRequest}
      activePage={route.page}
      onNavigate={navigate}
      onSelectPayment={roleProps.onSelectPayment}
      onOpenAuth={handleOpenAuth}
      onCurrentUserUpdated={updateCurrentUser}
      onPasswordChanged={handlePasswordChanged}
      onNotify={setMessage}
    >{content}</ProcurementLayout>
    {requestPanelOpen && <MakeRequestPage {...roleProps} role={route.role} onClose={() => setRequestPanelOpen(false)} onComplete={() => setRequestRefreshKey((key) => key + 1)} />}
    {requestDetailPanelOpen && <RequestDetailPanel key={selectedRequestId} requestId={selectedRequestId} role={route.role} currentUser={currentUser} onClose={() => setRequestDetailPanelOpen(false)} onNavigate={roleNavigate} onSelectRequest={roleProps.onSelectRequest} onRequestMutation={() => setRequestRefreshKey((key) => key + 1)} />}
    {invitePanelOpen && <InviteTeamMemberDialog
      scope={route.role === 'superadmin' ? 'superadmin' : 'admin'}
      initialValues={inviteDefaults}
      onClose={() => { setInvitePanelOpen(false); setInviteDefaults(null) }}
      onBulkUpload={() => { setInvitePanelOpen(false); setBulkInvitePanelOpen(true) }}
      onComplete={(result) => {
        setInvitePanelOpen(false)
        setInviteDefaults(null)
        setDirectoryRefreshKey((key) => key + 1)
        setMessage(result.emailSent ? `Invitation sent to ${result.email}.` : 'The account was created, but the email could not be sent. Use Resend invitation after email is configured.')
      }}
    />}
    {bulkInvitePanelOpen && <BulkInviteDialog
      scope={route.role === 'superadmin' ? 'superadmin' : 'admin'}
      onClose={() => setBulkInvitePanelOpen(false)}
      onComplete={(result) => {
        setDirectoryRefreshKey((key) => key + 1)
        setMessage(`${result.invited || 0} people invited from the CSV.`)
      }}
    />}
    <FeedbackToast message={message} type="success" onClose={() => setMessage('')} />
  </>
}

export default App
