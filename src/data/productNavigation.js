export const roleNavigation = {
  admin: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'people', label: 'People', icon: 'users', badge: '4' },
    { id: 'workflow', label: 'Roles & workflow', icon: 'roles' },
    { id: 'updates', label: 'Updates', icon: 'bell' },
    { id: 'settings', label: 'Settings', icon: 'audit' },
  ],
  superadmin: [
    { id: 'overview', label: 'Overview', icon: 'home' },
    { id: 'users', label: 'Users', icon: 'users', badge: '3' },
    { id: 'roles', label: 'Roles & workflow', icon: 'roles' },
    { id: 'requests', label: 'Requests', icon: 'send' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ],
  employee: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'requests', label: 'My requests', icon: 'send' },
    { id: 'updates', label: 'Updates', icon: 'bell', badge: '3' },
  ],
  approver: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'approvals', label: 'Approvals', icon: 'check', badge: '6' },
    { id: 'my-requests', label: 'Requests', icon: 'send' },
    { id: 'updates', label: 'Updates', icon: 'bell', badge: '4' },
  ],
  compliance: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'approvals', label: 'Approvals', icon: 'check' },
    { id: 'audit', label: 'Audit log', icon: 'list' },
    { id: 'my-requests', label: 'Requests', icon: 'send' },
    { id: 'updates', label: 'Updates', icon: 'bell' },
  ],
  finance: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'own-requests', label: 'Requests', icon: 'plus' },
    { id: 'payments', label: 'Payments', icon: 'send', badge: '4' },
    { id: 'breakdown', label: 'Breakdown', icon: 'audit' },
    { id: 'updates', label: 'Updates', icon: 'bell', badge: '4' },
  ],
  procurement: [
    { id: 'purchase-orders', label: 'Purchase orders', icon: 'send' },
    { id: 'updates', label: 'Updates', icon: 'bell' },
  ],
}

export const roleLabels = { superadmin: 'Super Admin', admin: 'Admin', employee: 'Employee', approver: 'Approver', compliance: 'Compliance Officer', finance: 'Finance Officer', procurement: 'Procurement Officer' }

export const authScreens = ['setup', 'password', 'verification', 'sign-in', 'forgot-password', 'reset-password']

/** Keep the signed-in person on a dashboard that can do the work their roles permit. */
export function productRole(role, permissions = []) {
  const roleNames = (Array.isArray(role) ? role : [role]).map((item) => String(item || '').toLowerCase().replace(/[^a-z]/g, ''))
  const permissionCodes = new Set(Array.isArray(permissions) ? permissions : [])

  if (roleNames.some((item) => item.includes('superadmin'))) return 'superadmin'
  if (roleNames.some((item) => item === 'admin' || item.includes('companyadmin') || item.includes('hradmin'))) return 'admin'
  if (roleNames.some((item) => item.includes('compliance'))) return 'compliance'
  if (roleNames.some((item) => item.includes('finance'))) return 'finance'
  if (roleNames.some((item) => item.includes('procurement'))) return 'procurement'
  if (roleNames.some((item) => item.includes('approv') || item.includes('teamlead') || item.includes('manager') || item === 'cto' || item === 'coo')) return 'approver'

  if (permissionCodes.has('manage_users')) return 'admin'
  if (permissionCodes.has('view_audit_logs')) return 'compliance'
  if (permissionCodes.has('process_payments') || permissionCodes.has('view_finance_dashboard')) return 'finance'
  if (permissionCodes.has('process_purchases')) return 'procurement'
  if (permissionCodes.has('approve_requests')) return 'approver'
  return 'employee'
}

export const extraRolePages = {
  superadmin: ['make-request', 'request-detail', 'approvals', 'review-request'],
  admin: ['approvals', 'review-request'],
  employee: ['request-detail', 'receipt', 'review-request'],
  approver: ['review-request', 'my-requests', 'make-request'],
  compliance: ['review-request', 'my-requests', 'make-request', 'request-detail'],
  finance: ['pay-out', 'after-payment', 'own-requests', 'receipt-check', 'make-request', 'review-request', 'approvals'],
  procurement: ['approvals', 'review-request'],
}

export function normalizeRoute(hash) {
  const path = hash.replace(/^#\/?/, '')
  if (!path || path === 'overview') return { role: 'superadmin', page: 'overview' }
  if (authScreens.includes(path.replace('auth/', ''))) return { role: 'auth', page: path.replace('auth/', '') }
  const [role, page] = path.split('/')
  const landingPages = { superadmin: 'overview', admin: 'home', employee: 'home', approver: 'home', compliance: 'home', finance: 'home', procurement: 'purchase-orders' }
  const valid = roleNavigation[role]?.some((item) => item.id === page) || extraRolePages[role]?.includes(page) || (page === 'approvals' && role === 'employee')
  return valid ? { role, page } : { role: landingPages[role] ? role : 'superadmin', page: landingPages[role] || 'overview' }
}

export function routeHash(role, page) {
  return `#/${role}/${page}`
}
