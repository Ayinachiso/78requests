import { apiRequest } from './apiClient.js'

function withQuery(path, values = {}) {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const suffix = query.toString()
  return suffix ? `${path}?${suffix}` : path
}

// Admin screens use these endpoints for onboarding, access changes, and workflow setup.
// The API remains the source of truth for permissions and whether a change needs approval.
export const managementApi = {
  listUsers: (filters = {}) => apiRequest(withQuery('/api/users', filters)),
  getUser: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}`),
  getUserPermissions: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/permissions`),
  setUserPermission: (id, code, body, confirmation) => apiRequest(`/api/users/${encodeURIComponent(id)}/permissions/${encodeURIComponent(code)}`, { method: 'PUT', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  // A person has one role. An empty roleId gives them the Employee role.
  createUser: (body, confirmation) => apiRequest('/api/users', { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  getBulkInviteTemplate: () => apiRequest('/api/users/bulk-invite/template'),
  bulkInvite: (file, dryRun = false, confirmation) => {
    const body = new FormData()
    body.append('file', file)
    return apiRequest(`/api/users/bulk-invite${dryRun ? '?dryRun=true' : ''}`, { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined })
  },
  updateUser: (id, body, confirmation) => apiRequest(`/api/users/${encodeURIComponent(id)}`, { method: 'PUT', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  resendInvitation: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/resend-invitation`, { method: 'POST' }),
  remindInvitation: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/invitation-reminder`, { method: 'POST' }),
  suspendUser: (id, reason, confirmation) => apiRequest(`/api/users/${encodeURIComponent(id)}/suspend`, { method: 'POST', body: { reason }, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  reactivateUser: (id, reason, confirmation) => apiRequest(`/api/users/${encodeURIComponent(id)}/reactivate`, { method: 'POST', body: { reason }, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  deactivateUser: (id, reason, acknowledgeWarnings = false, confirmation) => apiRequest(`/api/users/${encodeURIComponent(id)}/deactivate`, { method: 'POST', body: { reason, acknowledgeWarnings }, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  getUserLeaverCheck: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/leaver-check`),
  getUserRole: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/role`),
  updateUserRole: (id, body, confirmation) => apiRequest(`/api/users/${encodeURIComponent(id)}/role`, { method: 'PUT', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  twoFactorOverview: (requiredButOff = false) => apiRequest(`/api/users/two-factor${requiredButOff ? '?requiredButOff=true' : ''}`),
  resetUserTwoFactor: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/2fa/reset`, { method: 'POST' }),
  resetUserPasskeys: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/passkeys`, { method: 'DELETE' }),
  listRoles: () => apiRequest('/api/roles'),
  listRoleOptions: () => apiRequest('/api/role-options'),
  listPermissions: () => apiRequest('/api/permissions'),
  createRole: (body, confirmation) => apiRequest('/api/roles', { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  deleteRole: (id, reason) => apiRequest(`/api/roles/${encodeURIComponent(id)}`, { method: 'DELETE', body: { reason } }),
  updateRolePermissions: (id, body, confirmation) => apiRequest(`/api/roles/${encodeURIComponent(id)}/permissions`, { method: 'PUT', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  listDepartments: () => apiRequest('/api/departments'),
  // Admin setup endpoints include membership counts and support department changes.
  listManagedDepartments: (filters = {}) => apiRequest(withQuery('/api/admin/departments', filters)),
  createDepartment: (body) => apiRequest('/api/admin/departments', { method: 'POST', body }),
  deleteDepartment: (id) => apiRequest(`/api/admin/departments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  restoreDepartment: (id) => apiRequest(`/api/admin/departments/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  getInvitationSettings: () => apiRequest('/api/settings/invitations'),
  updateInvitationSettings: (body) => apiRequest('/api/settings/invitations', { method: 'PUT', body }),
  listSettings: () => apiRequest('/api/settings'),
  updateSetting: (key, body, confirmation) => apiRequest(`/api/settings/${encodeURIComponent(key)}`, { method: 'PUT', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  listRequestCategories: (active) => apiRequest(withQuery('/api/admin/request-categories', { active })),
  createRequestCategory: (body) => apiRequest('/api/admin/request-categories', { method: 'POST', body }),
  updateRequestCategory: (id, body) => apiRequest(`/api/admin/request-categories/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  setRequestCategoryStatus: (id, body) => apiRequest(`/api/admin/request-categories/${encodeURIComponent(id)}/status`, { method: 'PATCH', body }),
  listApprovalRules: (filters = {}) => apiRequest(withQuery('/api/admin/approval-rules', filters)),
  createApprovalRule: (body) => apiRequest('/api/admin/approval-rules', { method: 'POST', body }),
  updateApprovalRule: (id, body) => apiRequest(`/api/admin/approval-rules/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteApprovalRule: (id) => apiRequest(`/api/admin/approval-rules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  previewApprovalRoute: (filters = {}) => apiRequest(withQuery('/api/admin/approval-rules/preview', filters)),
  getDepartmentApprovalHierarchy: (id) => apiRequest(`/api/admin/departments/${encodeURIComponent(id)}/approval-hierarchy`),
  updateDepartmentApprovalHierarchy: (id, body) => apiRequest(`/api/admin/departments/${encodeURIComponent(id)}/approval-hierarchy`, { method: 'PUT', body }),
  updateRoleApprovalSettings: (id, body) => apiRequest(`/api/admin/roles/${encodeURIComponent(id)}/approval-settings`, { method: 'PATCH', body }),
  listDelegations: () => apiRequest('/api/approvers/delegations'),
  createDelegation: (body) => apiRequest('/api/approvers/delegations', { method: 'POST', body }),
  endDelegation: (id) => apiRequest(`/api/approvers/delegations/${encodeURIComponent(id)}`, { method: 'PATCH', body: { end: true } }),
  getMyAvailability: () => apiRequest('/api/auth/me/availability'),
  updateMyAvailability: (body) => apiRequest('/api/auth/me/availability', { method: 'PUT', body }),
  clearMyAvailability: () => apiRequest('/api/auth/me/availability', { method: 'DELETE' }),
  getUserAvailability: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/availability`),
  updateUserAvailability: (id, body) => apiRequest(`/api/users/${encodeURIComponent(id)}/availability`, { method: 'PUT', body }),
  clearUserAvailability: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/availability`, { method: 'DELETE' }),
  getHandover: () => apiRequest('/api/super-admin/handover'),
  startHandover: (body, confirmation) => apiRequest('/api/super-admin/handover', { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  acceptHandover: (id, body = {}) => apiRequest(`/api/super-admin/handover/${encodeURIComponent(id)}/accept`, { method: 'POST', body }),
  declineHandover: (id, body = {}) => apiRequest(`/api/super-admin/handover/${encodeURIComponent(id)}/decline`, { method: 'POST', body }),
  cancelHandover: (id, body = {}) => apiRequest(`/api/super-admin/handover/${encodeURIComponent(id)}/cancel`, { method: 'POST', body }),
  pendingChanges: (filters = {}) => apiRequest(withQuery('/api/pending-changes', filters)),
  pendingChange: (id) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}`),
  approvePendingChange: (id, body = {}, confirmation) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}/approve`, { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  rejectPendingChange: (id, note) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}/reject`, { method: 'POST', body: { note } }),
  cancelPendingChange: (id, body = {}) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}/cancel`, { method: 'POST', body }),
}
