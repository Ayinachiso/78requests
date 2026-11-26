import { apiRequest } from './apiClient.js'

function withQuery(path, values = {}) {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const suffix = query.toString()
  return suffix ? `${path}?${suffix}` : path
}

export const managementApi = {
  listUsers: (filters = {}) => apiRequest(withQuery('/api/users', filters)),
  getUser: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}`),
  createUser: (body) => apiRequest('/api/users', { method: 'POST', body }),
  updateUser: (id, body) => apiRequest(`/api/users/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  resendInvitation: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/resend-invitation`, { method: 'POST' }),
  suspendUser: (id, reason) => apiRequest(`/api/users/${encodeURIComponent(id)}/suspend`, { method: 'POST', body: { reason } }),
  reactivateUser: (id, reason) => apiRequest(`/api/users/${encodeURIComponent(id)}/reactivate`, { method: 'POST', body: { reason } }),
  deactivateUser: (id, reason) => apiRequest(`/api/users/${encodeURIComponent(id)}/deactivate`, { method: 'POST', body: { reason } }),
  listUserRoles: (id) => apiRequest(`/api/users/${encodeURIComponent(id)}/roles`),
  assignUserRole: (id, body) => apiRequest(`/api/users/${encodeURIComponent(id)}/roles`, { method: 'POST', body }),
  removeUserRole: (id, roleId) => apiRequest(`/api/users/${encodeURIComponent(id)}/roles/${encodeURIComponent(roleId)}`, { method: 'DELETE' }),
  listRoles: () => apiRequest('/api/roles'),
  listDepartments: () => apiRequest('/api/departments'),
  listPositions: () => apiRequest('/api/positions'),
  getInvitationSettings: () => apiRequest('/api/settings/invitations'),
  updateInvitationSettings: (body) => apiRequest('/api/settings/invitations', { method: 'PUT', body }),
}
