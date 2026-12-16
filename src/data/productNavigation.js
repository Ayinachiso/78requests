export const roleNavigation = {
  admin: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'my-requests', label: 'Requests', icon: 'send' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
    { id: 'make-request', label: 'Make a request', icon: 'plus' },
    { id: 'users', label: 'People', icon: 'users' },
    { id: 'workflow', label: 'Roles & workflow', icon: 'roles' },
    { id: 'settings', label: 'Settings', icon: 'audit' },
  ],
  superadmin: [
    { id: 'overview', label: 'Overview', icon: 'home' },
    { id: 'requests', label: 'Requests', icon: 'plus' },
    { id: 'flagged', label: 'Escalations', icon: 'flag' },
    { id: 'users', label: 'Users', icon: 'users' },
    { id: 'roles', label: 'Roles & workflow', icon: 'roles' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ],
  employee: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'requests', label: 'My requests', icon: 'send' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
  ],
  approver: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'my-requests', label: 'Requests', icon: 'send' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
  ],
  compliance: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
    { id: 'compliance', label: 'Compliance', icon: 'shield' },
    { id: 'compliance-team', label: 'Compliance team', icon: 'users' },
    { id: 'my-requests', label: 'Requests', icon: 'send' },
  ],
  finance: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'own-requests', label: 'Requests', icon: 'plus' },
    { id: 'payments', label: 'Payments', icon: 'send', badge: '4' },
    { id: 'breakdown', label: 'Breakdown', icon: 'audit' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
  ],
}

export const roleLabels = { superadmin: 'Super Admin', admin: 'Workspace access', employee: 'Employee', approver: 'Approver', compliance: 'Compliance', finance: 'Finance' }

export const authScreens = ['setup', 'password', 'verification', 'sign-in', 'forgot-password', 'reset-password']

/** Keep the signed-in person on a dashboard that can do the work their roles permit. */
export function productRole(role, permissions = [], canApprove) {
  const roleNames = (Array.isArray(role) ? role : [role]).map((item) => {
    const name = item && typeof item === 'object' ? item.name || item.roleName : item
    return String(name || '').toLowerCase().replace(/[^a-z]/g, '')
  })
  const permissionCodes = new Set(Array.isArray(permissions) ? permissions : [])

  if (roleNames.some((item) => item.includes('superadmin'))) return 'superadmin'
  if (permissionCodes.has('full_audit') || roleNames.some((item) => item.includes('compliance') || item.includes('auditor'))) return 'compliance'
  if (permissionCodes.has('finance_access') || roleNames.some((item) => item.includes('finance'))) return 'finance'
  if (permissionCodes.has('hr_access') || permissionCodes.has('manage_roles') || permissionCodes.has('manage_settings') || permissionCodes.has('configure_workflow') || permissionCodes.has('view_audit_logs')) return 'admin'
  // The API's canApprove flag is computed from the active approval route (or delegation).
  // It is the authoritative switch for the Approvals workspace; static role permissions may lag.
  if (typeof canApprove === 'boolean') return canApprove ? 'approver' : 'employee'
  if (permissionCodes.has('view_assigned_requests') && (permissionCodes.has('approve_requests') || roleNames.some((item) => item.includes('approv') || item.includes('teamlead') || item.includes('manager') || item.includes('headofdepartment') || item === 'cto'))) return 'approver'
  return 'employee'
}

export const extraRolePages = {
  superadmin: ['make-request', 'request-detail', 'receipt', 'approvals', 'review-request', 'finance', 'finance-payments', 'finance-breakdown', 'finance-detail', 'flagged', 'handover', 'account-security', 'audit'],
  admin: ['all-requests', 'approvals', 'review-request', 'my-requests', 'make-request', 'request-detail', 'receipt', 'handover', 'account-security', 'audit'],
  employee: ['all-requests', 'make-request', 'request-detail', 'receipt', 'review-request', 'handover', 'account-security', 'audit'],
  approver: ['all-requests', 'approvals', 'review-request', 'my-requests', 'make-request', 'request-detail', 'receipt', 'handover', 'account-security', 'audit'],
  compliance: ['all-requests', 'approvals', 'review-request', 'my-requests', 'make-request', 'request-detail', 'receipt', 'handover', 'account-security', 'compliance-red-flags', 'compliance-reviews', 'compliance-findings', 'compliance-holds', 'compliance-team', 'audit'],
  finance: ['all-requests', 'pay-out', 'after-payment', 'own-requests', 'receipt-check', 'make-request', 'review-request', 'approvals', 'receipt', 'handover', 'account-security', 'audit'],
}

const financePages = new Set(['finance', 'finance-payments', 'finance-breakdown', 'finance-detail', 'payments', 'breakdown', 'pay-out', 'after-payment', 'receipt-check'])
const permissionPageRules = {
  'make-request': ['submit_request'],
  'my-requests': ['view_own_requests'],
  'own-requests': ['view_own_requests'],
  requests: ['view_own_requests'],
  'all-requests': ['read_all_records'],
  receipt: ['upload_receipts'],
  users: ['hr_access'],
  workflow: ['manage_roles', 'configure_workflow'],
  roles: ['manage_roles'],
  settings: ['manage_settings'],
  audit: ['view_audit_logs'],
  compliance: ['full_audit'],
  'compliance-red-flags': ['full_audit'],
}

/** Whether this signed-in user can open a route or use its permission-backed work area. */
export function canAccessDashboardPage(role, page, permissions = [], canApprove) {
  const permissionCodes = new Set(Array.isArray(permissions) ? permissions : [])
  const hasAny = (codes) => codes.some((code) => permissionCodes.has(code))
  const approvalAccess = typeof canApprove === 'boolean'
    ? canApprove
    : permissionCodes.has('approve_requests') && permissionCodes.has('view_assigned_requests')

  if (page === 'home') {
    if (role === 'superadmin' || role === 'employee') return true
    if (role === 'approver') return approvalAccess
    if (role === 'finance') return permissionCodes.has('finance_access')
    if (role === 'compliance') return permissionCodes.has('full_audit')
    if (role === 'admin') return hasAny(['hr_access', 'manage_roles', 'manage_settings', 'configure_workflow', 'view_audit_logs'])
    return false
  }
  if (page === 'overview') return role === 'superadmin'
  if (page === 'updates') return false
  // The API returns only this person's own events unless their permissions
  // grant wider audit access.
  if (page === 'audit') return true
  if (page === 'account-security') return true
  if (page === 'handover' || page === 'flagged') return role === 'superadmin'
  if (page === 'approvals' || page === 'review-request') return approvalAccess
  if (financePages.has(page)) return permissionCodes.has('finance_access')
  if (['compliance', 'compliance-red-flags', 'compliance-reviews', 'compliance-findings', 'compliance-holds'].includes(page)) return role !== 'superadmin' && permissionCodes.has('full_audit')
  if (page === 'compliance-team') return role === 'compliance' && permissionCodes.has('full_audit')
  if (permissionPageRules[page]) return role === 'superadmin' || hasAny(permissionPageRules[page])
  if (page === 'request-detail') return role === 'superadmin' || hasAny(['view_own_requests', 'read_all_records']) || approvalAccess
  if (page === 'requests') return role === 'superadmin' || hasAny(permissionPageRules.requests)
  return false
}

export function dashboardHome(role) {
  return role === 'superadmin' ? 'overview' : 'home'
}

export function normalizeRoute(hash) {
  const path = hash.replace(/^#\/?/, '')
  if (!path || path === 'overview') return { role: 'superadmin', page: 'overview' }
  if (authScreens.includes(path.replace('auth/', ''))) return { role: 'auth', page: path.replace('auth/', '') }
  const [role, page] = path.split('/')
  const landingPages = { superadmin: 'overview', admin: 'home', employee: 'home', approver: 'home', compliance: 'home', finance: 'home' }
  const valid = roleNavigation[role]?.some((item) => item.id === page) || extraRolePages[role]?.includes(page) || (page === 'approvals' && role === 'employee')
  return valid ? { role, page } : { role: landingPages[role] ? role : 'superadmin', page: landingPages[role] || 'overview' }
}

export function routeHash(role, page) {
  return `#/${role}/${page}`
}
