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
    { id: 'audit', label: 'Audit log', icon: 'audit' },
    { id: 'updates', label: 'Updates', icon: 'bell' },
    { id: 'settings', label: 'Settings', icon: 'audit' },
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
  finance: [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'make-request', label: 'Requests', icon: 'plus' },
    { id: 'payments', label: 'Payments', icon: 'send', badge: '4' },
    { id: 'breakdown', label: 'Breakdown', icon: 'audit' },
    { id: 'updates', label: 'Updates', icon: 'bell', badge: '4' },
  ],
  procurement: [
    { id: 'purchase-orders', label: 'Purchase orders', icon: 'send' },
    { id: 'updates', label: 'Updates', icon: 'bell' },
  ],
}

export const roleLabels = { superadmin: 'Super Admin', admin: 'Admin', employee: 'Employee', approver: 'Approver', finance: 'Finance Officer', procurement: 'Procurement Officer' }

export const authScreens = ['setup', 'password', 'verification', 'sign-in', 'forgot-password', 'reset-password']
export const extraRolePages = {
  employee: ['request-detail', 'receipt', 'review-request'],
  approver: ['review-request', 'my-requests', 'make-request'],
  finance: ['pay-out', 'after-payment', 'own-requests', 'receipt-check', 'make-request', 'review-request'],
}

export function normalizeRoute(hash) {
  const path = hash.replace(/^#\/?/, '')
  if (!path || path === 'overview') return { role: 'superadmin', page: 'overview' }
  if (authScreens.includes(path.replace('auth/', ''))) return { role: 'auth', page: path.replace('auth/', '') }
  const [role, page] = path.split('/')
  const landingPages = { superadmin: 'overview', admin: 'home', employee: 'home', approver: 'home', finance: 'home', procurement: 'purchase-orders' }
  const valid = roleNavigation[role]?.some((item) => item.id === page) || extraRolePages[role]?.includes(page) || (page === 'approvals' && ['employee', 'finance'].includes(role))
  return valid ? { role, page } : { role: landingPages[role] ? role : 'superadmin', page: landingPages[role] || 'overview' }
}

export function routeHash(role, page) {
  return `#/${role}/${page}`
}
