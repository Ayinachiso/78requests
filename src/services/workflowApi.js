import { apiRequest } from './apiClient.js'

function queryString(values = {}) {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const result = query.toString()
  return result ? `?${result}` : ''
}

/** Request, approval, finance, and notification calls used across the role dashboards. */
export const workflowApi = {
  categories: (active = true) => apiRequest(`/api/request-categories${queryString({ active })}`),
  requests: (filters = {}) => apiRequest(`/api/requests${queryString(filters)}`),
  request: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}`),
  approvalHistory: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/approval-history`),
  cancelRequest: (id, reason) => apiRequest(`/api/requests/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: reason ? { reason } : {} }),
  resubmitRequest: (id, body) => apiRequest(`/api/requests/${encodeURIComponent(id)}/resubmit`, { method: 'POST', body }),
  attachments: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/attachments`),
  uploadAttachment: (id, file) => {
    const body = new FormData()
    body.append('file', file)
    // apiClient leaves Content-Type unset for FormData so the browser can add its boundary.
    return apiRequest(`/api/requests/${encodeURIComponent(id)}/attachments`, { method: 'POST', body })
  },
  uploadReceipt: (id, file, amount, note) => {
    const body = new FormData()
    body.append('file', file)
    body.append('amount', String(amount))
    if (note) body.append('note', note)
    return apiRequest(`/api/requests/${encodeURIComponent(id)}/receipts`, { method: 'POST', body })
  },
  // Procurement and General have different request DTOs, so keep their API calls separate.
  submitProcurement: (body) => apiRequest('/api/procurement-requests', { method: 'POST', body }),
  submitGeneral: (body) => apiRequest('/api/general-requests', { method: 'POST', body }),
  pendingApprovals: () => apiRequest('/api/approvals/pending'),
  approve: (stepId, body = {}) => apiRequest(`/api/approvals/${encodeURIComponent(stepId)}/approve`, { method: 'POST', body }),
  reject: (stepId, reason) => apiRequest(`/api/approvals/${encodeURIComponent(stepId)}/reject`, { method: 'POST', body: { reason } }),
  returnForChanges: (stepId, reason, destination = 'OriginalRequester') => apiRequest(`/api/approvals/${encodeURIComponent(stepId)}/return`, { method: 'POST', body: { reason, destination } }),
  financePending: () => apiRequest('/api/finance/requests/pending'),
  financeDetails: (id) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}`),
  recordPayment: (id, body) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/payments`, { method: 'POST', body }),
  reconcile: (id, body) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/reconciliation`, { method: 'POST', body }),
  confirmRefund: (id) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/refund/confirm`, { method: 'POST' }),
  notifications: (filters = {}) => apiRequest(`/api/notifications${queryString(filters)}`),
  unreadCount: () => apiRequest('/api/notifications/unread-count'),
  markNotificationRead: (id) => apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => apiRequest('/api/notifications/read-all', { method: 'POST' }),
}
