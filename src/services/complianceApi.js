import { apiRequest } from './apiClient.js'

function withQuery(path, values = {}) {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const suffix = query.toString()
  return suffix ? `${path}?${suffix}` : path
}

export const complianceApi = {
  team: () => apiRequest('/api/compliance/team'),
  setTeamMember: (userId, body) => apiRequest(`/api/compliance/team/members/${encodeURIComponent(userId)}`, { method: 'PUT', body }),
  removeTeamMember: (userId, body) => apiRequest(`/api/compliance/team/members/${encodeURIComponent(userId)}/remove`, { method: 'POST', body }),
  setMemberAccess: (userId, body) => apiRequest(`/api/compliance/team/members/${encodeURIComponent(userId)}/access`, { method: 'PUT', body }),
  handOverHead: (body) => apiRequest('/api/compliance/team/head', { method: 'POST', body }),
  reviews: () => apiRequest('/api/compliance/reviews'),
  recordReview: (note) => apiRequest('/api/compliance/reviews', { method: 'POST', body: { note } }),
  findings: (filters = {}) => apiRequest(withQuery('/api/compliance/findings', filters)),
  finding: (id) => apiRequest(`/api/compliance/findings/${encodeURIComponent(id)}`),
  createFinding: (body) => apiRequest('/api/compliance/findings', { method: 'POST', body }),
  addFindingNote: (id, text) => apiRequest(`/api/compliance/findings/${encodeURIComponent(id)}/notes`, { method: 'POST', body: { text } }),
  flagFinding: (id, holdRequestIds = []) => apiRequest(`/api/compliance/findings/${encodeURIComponent(id)}/flag`, { method: 'POST', body: { holdRequestIds } }),
  resolveFinding: (id, resolution) => apiRequest(`/api/compliance/findings/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: { resolution } }),
  holds: (active = true) => apiRequest(withQuery('/api/compliance/holds', { active })),
  placeHold: (body) => apiRequest('/api/compliance/holds', { method: 'POST', body }),
  liftHold: (id, reason) => apiRequest(`/api/compliance/holds/${encodeURIComponent(id)}/lift`, { method: 'POST', body: { reason } }),
  redFlagRules: () => apiRequest('/api/compliance/red-flag-rules'),
  setRedFlagRule: (code, isOn, reason) => apiRequest(`/api/compliance/red-flag-rules/${encodeURIComponent(code)}`, { method: 'PUT', body: { isOn, reason } }),
  redFlags: (filters = {}) => apiRequest(withQuery('/api/compliance/red-flags', filters)),
  dismissRedFlag: (id, reason) => apiRequest(`/api/compliance/red-flags/${encodeURIComponent(id)}/dismiss`, { method: 'POST', body: { reason } }),
  redFlagToFinding: (id, body = {}) => apiRequest(`/api/compliance/red-flags/${encodeURIComponent(id)}/finding`, { method: 'POST', body }),
  flaggedFindings: () => apiRequest('/api/super-admin/findings'),
  flaggedFinding: (id) => apiRequest(`/api/super-admin/findings/${encodeURIComponent(id)}`),
  replyToFinding: (id, text) => apiRequest(`/api/super-admin/findings/${encodeURIComponent(id)}/replies`, { method: 'POST', body: { text } }),
}
