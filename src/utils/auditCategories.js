const auditCategoryStyles = {
  signin: 'sign-in',
  authentication: 'sign-in',
  users: 'users',
  access: 'users',
  outofoffice: 'out-of-office',
  delegation: 'out-of-office',
  roles: 'roles',
  permissions: 'roles',
  settings: 'settings',
  security: 'settings',
  requests: 'requests',
  approvals: 'approvals',
  finance: 'finance',
  setup: 'setup',
  rulechange: 'rule-change',
  superadmin: 'super-admin',
  other: 'other',
}

const auditCategoryLabels = {
  signin: 'Sign-in',
  authentication: 'Sign-in',
  users: 'Users',
  access: 'Access',
  outofoffice: 'Out of office',
  delegation: 'Delegation',
  roles: 'Roles',
  permissions: 'Permissions',
  settings: 'Settings',
  security: 'Security',
  requests: 'Requests',
  approvals: 'Approvals',
  finance: 'Finance',
  setup: 'Setup',
  rulechange: 'Rule change',
  superadmin: 'Super admin',
  other: 'Other',
}

function normalizeAuditCategory(category) {
  return String(category || 'Other').replace(/[^a-z\d]/gi, '').toLowerCase()
}

export function auditCategoryStyle(category) {
  return auditCategoryStyles[normalizeAuditCategory(category)] || 'other'
}

export function auditCategoryLabel(category) {
  const normalized = normalizeAuditCategory(category)
  if (auditCategoryLabels[normalized]) return auditCategoryLabels[normalized]
  return String(category || 'Other')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
}
