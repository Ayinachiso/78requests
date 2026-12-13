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
