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
  // Position selects the default role; roleId is optional when the Super Admin wants to override it.
  createUser: (body) => apiRequest('/api/users', { method: 'POST', body }),
  getBulkInviteTemplate: () => apiRequest('/api/users/bulk-invite/template'),
  bulkInvite: (file, dryRun = false) => {
    const body = new FormData()
    body.append('file', file)
    return apiRequest(`/api/users/bulk-invite${dryRun ? '?dryRun=true' : ''}`, { method: 'POST', body })
  },
  updateUser: (id, body) => apiRequest(`/api/users/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  resendInvitation: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/resend-invitation`, { method: 'POST' }),
  suspendUser: (id, reason) => apiRequest(`/api/users/${encodeURIComponent(id)}/suspend`, { method: 'POST', body: { reason } }),
  reactivateUser: (id, reason) => apiRequest(`/api/users/${encodeURIComponent(id)}/reactivate`, { method: 'POST', body: { reason } }),
  deactivateUser: (id, reason) => apiRequest(`/api/users/${encodeURIComponent(id)}/deactivate`, { method: 'POST', body: { reason } }),
  listUserRoles: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/roles`),
  // The backend checks role permissions and department scope before applying this change.
  assignUserRole: (id, body) => apiRequest(`/api/users/${encodeURIComponent(id)}/roles`, { method: 'POST', body }),
  removeUserRole: (id, roleId) => apiRequest(`/api/users/${encodeURIComponent(id)}/roles/${encodeURIComponent(roleId)}`, { method: 'DELETE' }),
  listRoles: () => apiRequest('/api/roles'),
  listPermissions: () => apiRequest('/api/permissions'),
  createRole: (body) => apiRequest('/api/roles', { method: 'POST', body }),
  deleteRole: (id, reason) => apiRequest(`/api/roles/${encodeURIComponent(id)}`, { method: 'DELETE', body: { reason } }),
  updateRolePermissions: (id, body) => apiRequest(`/api/roles/${encodeURIComponent(id)}/permissions`, { method: 'PUT', body }),
  listDepartments: () => apiRequest('/api/departments'),
  // Admin setup endpoints include membership counts and support department changes.
  listManagedDepartments: (filters = {}) => apiRequest(withQuery('/api/admin/departments', filters)),
  createDepartment: (body) => apiRequest('/api/admin/departments', { method: 'POST', body }),
  deleteDepartment: (id) => apiRequest(`/api/admin/departments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  restoreDepartment: (id) => apiRequest(`/api/admin/departments/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  listPositions: () => apiRequest('/api/positions'),
  getInvitationSettings: () => apiRequest('/api/settings/invitations'),
  updateInvitationSettings: (body) => apiRequest('/api/settings/invitations', { method: 'PUT', body }),
  listSettings: () => apiRequest('/api/settings'),
  updateSetting: (key, body) => apiRequest(`/api/settings/${encodeURIComponent(key)}`, { method: 'PUT', body }),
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
  createPosition: (body) => apiRequest('/api/admin/positions', { method: 'POST', body }),
  updatePositionApprovalSettings: (id, body) => apiRequest(`/api/admin/positions/${encodeURIComponent(id)}/approval-settings`, { method: 'PATCH', body }),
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
  startHandover: (body) => apiRequest('/api/super-admin/handover', { method: 'POST', body }),
  approveHandover: (id, body = {}) => apiRequest(`/api/super-admin/handover/${encodeURIComponent(id)}/approve`, { method: 'POST', body }),
  rejectHandover: (id, body) => apiRequest(`/api/super-admin/handover/${encodeURIComponent(id)}/reject`, { method: 'POST', body }),
  cancelHandover: (id, body = {}) => apiRequest(`/api/super-admin/handover/${encodeURIComponent(id)}/cancel`, { method: 'POST', body }),
  pendingChanges: (filters = {}) => apiRequest(withQuery('/api/pending-changes', filters)),
  pendingChange: (id) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}`),
  approvePendingChange: (id, body = {}) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}/approve`, { method: 'POST', body }),
  rejectPendingChange: (id, note) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}/reject`, { method: 'POST', body: { note } }),
  cancelPendingChange: (id, body = {}) => apiRequest(`/api/pending-changes/${encodeURIComponent(id)}/cancel`, { method: 'POST', body }),
}
