import { useMemo, useState } from 'react'
import { PageTitle, SearchInput } from './ProcurementUI.jsx'
import StatusBadge from './StatusBadge.jsx'
import Icon from './Icon.jsx'
import FeedbackToast from './FeedbackToast.jsx'
import { dateTime, requestMoney, requestReference, requestTitle } from '../services/requestPresentation.js'
import '../styles/request-lists.css'

const statusOptions = [
  ['Draft', 'Draft'], ['Submitted', 'Submitted'], ['InReview', 'In review'],
  ['MoreInfoRequested', 'Returned'],
  ['Approved', 'Approved'], ['AwaitingPayment', 'Awaiting payment'],
  ['AwaitingReconciliation', 'Awaiting reconciliation'], ['ReceiptSubmitted', 'Receipt submitted'],
  ['RefundDue', 'Refund due'], ['Reconciled', 'Reconciled'], ['Closed', 'Closed'],
  ['Completed', 'Completed'], ['Rejected', 'Rejected'], ['Cancelled', 'Cancelled'],
]

const metricStatuses = {
  Pending: ['Draft', 'Submitted', 'InReview'],
  'Needs you': ['MoreInfoRequested', 'AwaitingReconciliation'],
  Approved: ['Approved', 'AwaitingPayment', 'AwaitingReconciliation', 'ReceiptSubmitted', 'RefundDue', 'Reconciled', 'Closed', 'Completed'],
}

function cleanStatus(status) {
  return String(status || '').replace(/[^a-z]/gi, '').toLowerCase()
}

function categoryName(request) {
  return request?.category?.name || request?.category || ''
}

function departmentName(request) {
  return request?.department?.name || request?.department || ''
}

function requesterName(request) {
  const requester = request?.requester
  if (typeof requester === 'string') return requester
  return requester?.fullName || requester?.name || requester?.email || ''
}

function statusPresentation(request) {
  const key = cleanStatus(request?.status)
  const labels = {
    draft: ['Draft', 'Draft'],
    submitted: ['Pending', 'Submitted for approval'],
    inreview: ['Pending', request?.currentApprover?.fullName || request?.currentApproverName ? `With ${request.currentApprover?.fullName || request.currentApproverName}` : 'In review'],
    moreinforequested: ['Returned', 'Needs your reply'],
    returned: ['Returned', 'Needs your reply'],
    approved: ['Approved', 'Approved'],
    awaitingpayment: ['Approved', 'With Finance'],
    awaitingreconciliation: ['Paid', 'Add your receipt'],
    receiptsubmitted: ['Paid', 'With Finance'],
    refunddue: ['Refund due', 'Refund due'],
    reconciled: ['Paid', 'Reconciled'],
    closed: ['Paid', 'Closed'],
    completed: ['Completed', 'Completed'],
    rejected: ['Rejected', 'Rejected'],
    cancelled: ['Cancelled', 'Cancelled'],
  }
  return labels[key] || [String(request?.status || 'Pending').replace(/([a-z])([A-Z])/g, '$1 $2'), '']
}

function RequestFilter({ selected, onToggle, onClear }) {
  const selectedCount = selected.size
  return <details className="request-filter-disclosure">
    <summary><Icon name="filter" size={17} />Filter{selectedCount > 0 && <span className="request-filter-count">{selectedCount}</span>}</summary>
    <div className="request-filter-options request-status-options">
      <div className="request-filter-options-head"><b>Status</b><button type="button" onClick={onClear} disabled={!selectedCount}>Clear all</button></div>
      {statusOptions.map(([value, label]) => <label key={value} className="request-status-option">
        <input type="checkbox" checked={selected.has(value)} onChange={() => onToggle(value)} />
        <span>{label}</span>
      </label>)}
    </div>
  </details>
}

function RequestListWorkspace({
  requests = [], loading = false, error = '', totalCount, onMakeRequest, onOpenRequest,
  title = 'Requests', description = 'Everything you’ve asked for, and where it is now.',
  searchPlaceholder = 'Search your requests', showMakeRequest = true, showPageTitle = true,
  showSummary = true, showSearch = true, showFooter = true, rowTypeLabel,
  className = '',
}) {
  const [search, setSearch] = useState('')
  const [selectedStatuses, setSelectedStatuses] = useState(() => new Set())
  const [metric, setMetric] = useState('All requests')

  const toggleStatus = (status) => setSelectedStatuses((previous) => {
    const next = new Set(previous)
    if (next.has(status)) next.delete(status)
    else next.add(status)
    return next
  })
  const clearFilters = () => { setSelectedStatuses(new Set()); setMetric('All requests') }

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    const selectedMetricStatuses = metricStatuses[metric]
    return requests.filter((request) => {
      const status = String(request.status || '')
      if (selectedMetricStatuses && !selectedMetricStatuses.includes(status)) return false
      if (selectedStatuses.size && !selectedStatuses.has(status)) return false
      if (!query) return true
      return [requestTitle(request), requestReference(request), categoryName(request), departmentName(request), requesterName(request)]
        .filter(Boolean).join(' ').toLowerCase().includes(query)
    })
  }, [requests, metric, selectedStatuses, search])

  const countMetric = (name) => name === 'All requests'
    ? (totalCount ?? requests.length)
    : requests.filter((request) => metricStatuses[name]?.includes(request.status)).length

  const metrics = [
    ['All requests', 'list'], ['Pending', 'clock'], ['Needs you', 'bell'], ['Approved', 'check'],
  ]

  return <div className={`request-list-page request-workspace ${className}`.trim()}>
    <FeedbackToast message={error} type="error" onClose={() => {}} />
    <FeedbackToast message={loading ? 'Loading requests…' : ''} type="loading" onClose={() => {}} />
    {showPageTitle && <PageTitle title={title} description={description} />}
    {showSummary && <div className="request-metrics request-summary-grid" aria-label="Request summary">
      {metrics.map(([label, icon]) => <button key={label} type="button" className={`request-summary-card${metric === label ? ' is-selected' : ''}`} onClick={() => setMetric(label)} aria-pressed={metric === label}>
        <span className="request-summary-icon"><Icon name={icon} size={21} /></span>
        <span className="request-summary-label">{label}</span>
        <strong>{countMetric(label)}</strong>
      </button>)}
    </div>}
    <section className="request-list-surface request-list-workspace-surface" aria-label="Requests">
      <div className="request-list-controls">
        {showSearch && <SearchInput value={search} onChange={setSearch} placeholder={searchPlaceholder} />}
        {(requests.length > 0 || totalCount > 0) && <RequestFilter selected={selectedStatuses} onToggle={toggleStatus} onClear={clearFilters} />}
        {showMakeRequest && <button type="button" className="request-make-button" onClick={onMakeRequest}><Icon name="plus" size={19} />Make a request</button>}
      </div>
      {loading ? null : visible.length ? <div className="request-list-rows">
        {visible.map((request) => {
          const [badge, context] = statusPresentation(request)
          const department = departmentName(request)
          const rowLabel = typeof rowTypeLabel === 'function' ? rowTypeLabel(request) : rowTypeLabel || department
          return <button key={request.id || request.requestId} type="button" className="request-list-row request-workspace-row" onClick={() => onOpenRequest?.(request)}>
            <span className="request-row-copy">
              <b>{requestTitle(request)}</b>
              <small>
                {rowLabel && <i>{rowLabel}</i>}
                {requestReference(request) && <span>{requestReference(request)}</span>}
                {categoryName(request) && <span>{categoryName(request)}</span>}
                {requestMoney(request) && requestMoney(request) !== '-' && <span>{requestMoney(request)}</span>}
                {(request.createdAt || request.submittedAt || request.requestedAt) && <span>{dateTime(request.createdAt || request.submittedAt || request.requestedAt)}</span>}
              </small>
            </span>
            <span className="request-row-status"><StatusBadge>{badge}</StatusBadge>{context && <small className={['Needs your reply', 'Add your receipt'].includes(context) ? 'request-action-needed' : undefined}>{context}</small>}</span>
            <span aria-hidden="true" className="request-row-arrow"><Icon name="arrow" size={18} /></span>
          </button>
        })}
      </div> : <p className="request-list-empty">{error ? 'Requests are unavailable right now.' : requests.length === 0 ? 'No requests yet.' : 'No requests match these filters.'}</p>}
      {showFooter && <div className="request-list-footer"><span>Showing {visible.length} of {totalCount ?? requests.length} requests</span></div>}
    </section>
  </div>
}

export default RequestListWorkspace
