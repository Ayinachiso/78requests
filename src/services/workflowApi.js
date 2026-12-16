import { apiRequest } from './apiClient.js'

function queryString(values = {}) {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const result = query.toString()
  return result ? `?${result}` : ''
}

async function fetchAllFinanceLedgerPages(filters = {}) {
  const requestedSize = Number(filters.pageSize) || 100
  const pageSize = Math.min(100, Math.max(1, requestedSize))
  const query = { ...filters, page: 1, pageSize }
  const firstPage = await apiRequest(`/api/finance/requests/ledger${queryString(query)}`)
  if (!Array.isArray(firstPage?.items)) return firstPage

  const items = [...firstPage.items]
  const totalCount = Number(firstPage.totalCount)
  const pageCount = Number.isFinite(totalCount) ? Math.ceil(totalCount / pageSize) : 1
  // The finance screens calculate summaries from the full ledger. Fetch each server page
  // in small batches so larger histories aren't silently truncated at the API's 100-row cap.
  for (let firstPageNumber = 2; firstPageNumber <= pageCount; firstPageNumber += 4) {
    const pages = Array.from({ length: Math.min(4, pageCount - firstPageNumber + 1) }, (_, offset) => firstPageNumber + offset)
    const results = await Promise.all(pages.map((page) => apiRequest(`/api/finance/requests/ledger${queryString({ ...filters, page, pageSize })}`)))
    results.forEach((result) => { if (Array.isArray(result?.items)) items.push(...result.items) })
  }
  return { ...firstPage, items, totalCount: Number.isFinite(totalCount) ? totalCount : items.length }
}

/** Request, approval, finance, and notification calls used across the role dashboards. */
export const workflowApi = {
  dashboard: () => apiRequest('/api/dashboard'),
  categories: (active = true) => apiRequest(`/api/request-categories${queryString({ active })}`),
  requests: (filters = {}) => apiRequest(`/api/requests${queryString(filters)}`),
  request: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}`),
  approvalHistory: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/approval-history`),
  timeline: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/timeline`),
  cancelRequest: (id, reason) => apiRequest(`/api/requests/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: reason ? { reason } : {} }),
  resubmitRequest: (id, body) => apiRequest(`/api/requests/${encodeURIComponent(id)}/resubmit`, { method: 'POST', body }),
  resubmitRejectedRequest: (id, body) => apiRequest(`/api/procurement-requests/${encodeURIComponent(id)}/resubmit`, { method: 'POST', body }),
  attachments: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/attachments`),
  downloadAttachment: (id, attachmentId, view = true) => apiRequest(`/api/requests/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}/file${view ? '?view=true' : ''}`, { responseType: 'blob' }),
  uploadAttachment: (id, file) => {
    const body = new FormData()
    body.append('file', file)
    // apiClient leaves Content-Type unset for FormData so the browser can add its boundary.
    return apiRequest(`/api/requests/${encodeURIComponent(id)}/attachments`, { method: 'POST', body })
  },
  uploadAttachments: (id, files) => {
    const body = new FormData()
    files.forEach((file) => body.append('files', file))
    return apiRequest(`/api/requests/${encodeURIComponent(id)}/attachments/batch`, { method: 'POST', body })
  },
  receipts: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/receipts`),
  downloadReceipt: (id, receiptId, view = true) => apiRequest(`/api/requests/${encodeURIComponent(id)}/receipts/${encodeURIComponent(receiptId)}/file${view ? '?view=true' : ''}`, { responseType: 'blob' }),
  uploadReceipt: (id, file, amount, note) => {
    const body = new FormData()
    body.append('file', file)
    body.append('amount', String(amount))
    if (note) body.append('note', note)
    return apiRequest(`/api/requests/${encodeURIComponent(id)}/receipts`, { method: 'POST', body })
  },
  requestRefunds: (id) => apiRequest(`/api/requests/${encodeURIComponent(id)}/refunds`),
  sendRefund: (id, { file, amount, reason, reference }) => {
    const body = new FormData()
    body.append('file', file)
    body.append('amount', String(amount))
    if (reason) body.append('reason', reason)
    if (reference) body.append('reference', reference)
    return apiRequest(`/api/requests/${encodeURIComponent(id)}/refunds`, { method: 'POST', body })
  },
  refundProof: (requestId, refundId, view = true) => apiRequest(`/api/requests/${encodeURIComponent(requestId)}/refunds/${encodeURIComponent(refundId)}/proof${view ? '?view=true' : ''}`, { responseType: 'blob' }),
  // Requests now use the procurement payload and workflow only.
  submitProcurement: (body) => apiRequest('/api/procurement-requests', { method: 'POST', body }),
  submitTopUp: (id, body) => apiRequest(`/api/procurement-requests/${encodeURIComponent(id)}/top-ups`, { method: 'POST', body }),
  pendingApprovals: () => apiRequest('/api/approvals/pending'),
  approve: (stepId, body = {}, confirmation) => apiRequest(`/api/approvals/${encodeURIComponent(stepId)}/approve`, { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  reject: (stepId, reason, allowResubmit = false) => apiRequest(`/api/approvals/${encodeURIComponent(stepId)}/reject`, { method: 'POST', body: { reason, allowResubmit } }),
  returnForChanges: (stepId, reason, destination = 'OriginalRequester') => apiRequest(`/api/approvals/${encodeURIComponent(stepId)}/return`, { method: 'POST', body: { reason, destination } }),
  financePending: () => apiRequest('/api/finance/requests/pending'),
  financeRequests: (filters = {}) => apiRequest(`/api/finance/requests/ledger${queryString(filters)}`),
  financeLedger: (filters = {}) => fetchAllFinanceLedgerPages(filters),
  financeDetails: (id) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}`),
  recordPayment: (id, body, confirmation) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/payments`, { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  reconcile: (id, body, confirmation) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/reconciliation`, { method: 'POST', body, headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  confirmRefund: (id, confirmation) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/refund/confirm`, { method: 'POST', headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  askForRefund: (id, body) => apiRequest(`/api/finance/requests/${encodeURIComponent(id)}/refund-requests`, { method: 'POST', body }),
  confirmRefundById: (requestId, refundId, confirmation) => apiRequest(`/api/finance/requests/${encodeURIComponent(requestId)}/refunds/${encodeURIComponent(refundId)}/confirm`, { method: 'POST', headers: confirmation ? { 'X-Passkey-Confirmation': confirmation } : undefined }),
  rejectRefund: (requestId, refundId, reason) => apiRequest(`/api/finance/requests/${encodeURIComponent(requestId)}/refunds/${encodeURIComponent(refundId)}/reject`, { method: 'POST', body: { reason } }),
  notifications: (filters = {}) => apiRequest(`/api/notifications${queryString(filters)}`),
  unreadCount: () => apiRequest('/api/notifications/unread-count'),
  markNotificationRead: (id) => apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => apiRequest('/api/notifications/read-all', { method: 'POST' }),
}
