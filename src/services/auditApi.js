import { apiRequest } from './apiClient.js'

function withQuery(path, values = {}) {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.filter((item) => item !== undefined && item !== null && item !== '').forEach((item) => query.append(key, item))
    } else if (value !== undefined && value !== null && value !== '') {
      query.set(key, value)
    }
  })
  const suffix = query.toString()
  return suffix ? `${path}?${suffix}` : path
}

// The audit screen gets its filter options from the API so new backend categories appear automatically.
export const auditApi = {
  // Pass the selected category to the server so paging and filtering stay consistent.
  list: (filters = {}) => apiRequest(withQuery('/api/audit-logs', filters)),
  detail: (id) => apiRequest(`/api/audit-logs/${encodeURIComponent(id)}`),
  requestTrail: (requestId, filters = {}) => apiRequest(withQuery(`/api/audit-logs/requests/${encodeURIComponent(requestId)}`, filters)),
  userActivity: (userId, filters = {}) => apiRequest(withQuery(`/api/audit-logs/users/${encodeURIComponent(userId)}`, filters)),
  superAdminActivity: (filters = {}) => apiRequest(withQuery('/api/audit-logs/super-admin-activity', filters)),
  listActions: () => apiRequest('/api/audit-logs/actions'),
  listCategories: () => apiRequest('/api/audit-logs/categories'),
  listGroups: () => apiRequest('/api/audit-logs/groups'),
}
