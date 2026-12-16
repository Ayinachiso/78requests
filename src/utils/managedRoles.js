const retiredRoleNames = new Set(['internal auditor'])

export function isRetiredRoleName(name) {
  return retiredRoleNames.has(String(name || '').trim().toLowerCase())
}

export function managedRolesFrom(result) {
  const roles = Array.isArray(result) ? result : result?.items || []
  return roles.filter((role) => !isRetiredRoleName(role?.name))
}

export function isSuperAdminRole(role) {
  return String(role?.name || '').trim().toLowerCase() === 'super admin'
}

// The departments API currently returns only id and name. Accept both the
// canonical backend name and the label used in existing organization data.
export function isPeopleOperationsDepartment(value) {
  const normalized = String(value || '').trim().toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ')
  return normalized === 'people operations' || normalized === 'people and operations'
}

// The public role-options lookup returns names only. HR screens use this as a
// UI guard; the API still makes the authoritative admin-role decision.
export function isLikelyAdminRoleName(name) {
  return /super\s*admin|admin|finance|human\s*resources|\bhr\b|people\s*operations|people\s*ops|compliance|auditor|information\s*security/i.test(String(name || ''))
}
