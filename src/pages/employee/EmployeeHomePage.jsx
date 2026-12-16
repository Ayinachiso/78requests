import { useEffect, useMemo, useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import Icon from '../../components/Icon.jsx'
import RequestListWorkspace from '../../components/RequestListWorkspace.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import '../../styles/employee-dashboard.css'

const pageSize = 100
const statusGroups = [
  { label: 'Submitted', icon: 'requests', statuses: ['submitted'] },
  { label: 'Pending', icon: 'clock', statuses: ['inreview'] },
  { label: 'Returned', icon: 'bell', statuses: ['moreinforequested', 'returned'] },
  { label: 'Approved', icon: 'check', statuses: ['approved', 'awaitingpayment', 'awaitingreconciliation', 'receiptsubmitted', 'refunddue', 'reconciled', 'closed'] },
  { label: 'Rejected', icon: 'close', statuses: ['rejected'] },
  { label: 'Completed', icon: 'check', statuses: ['completed'] },
]

function cleanStatus(status) {
  return String(status || '').replace(/[^a-z]/gi, '').toLowerCase()
}

function displayValue(value) {
  if (typeof value === 'string') return value
  return value?.name || value?.fullName || value?.title || ''
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' }).format(new Date()))
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

async function loadRequests(requesterId) {
  const firstPage = await workflowApi.requests({ requesterId, page: 1, pageSize })
  const firstItems = apiItems(firstPage)
  const count = Number(firstPage?.totalCount ?? firstItems.length)
  const pages = Math.ceil(count / pageSize)
  if (pages <= 1) return { items: firstItems, totalCount: count }

  const laterPages = await Promise.all(Array.from({ length: pages - 1 }, (_, index) =>
    workflowApi.requests({ requesterId, page: index + 2, pageSize }),
  ))
  return { items: [...firstItems, ...laterPages.flatMap(apiItems)], totalCount: count }
}

function EmployeeHomePage({ onNavigate, onSelectRequest, currentUser, refreshKey = 0 }) {
  const canViewOwnRequests = Boolean(currentUser?.permissions?.includes('view_own_requests'))
  const [showInstall, setShowInstall] = useState(() => {
    try { return localStorage.getItem('78requests-install-dismissed-employee') !== 'true' }
    catch { return true }
  })
  const [rows, setRows] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isApiConfigured() || !canViewOwnRequests) { setRows([]); setTotalCount(0); setError(''); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    setError('')
    loadRequests(currentUser?.id)
      .then(({ items, totalCount: count }) => {
        if (active) { setRows(items); setTotalCount(count); setError('') }
      })
      .catch((requestError) => {
        if (active) { setRows([]); setTotalCount(0); setError(requestError.message || 'Could not load your requests.') }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [canViewOwnRequests, currentUser?.id, refreshKey])

  const dismissInstall = () => {
    setShowInstall(false)
    try { localStorage.setItem('78requests-install-dismissed-employee', 'true') }
    catch { /* Session-only dismissal is fine. */ }
  }
  const name = currentUser?.fullName || currentUser?.name || currentUser?.email || ''
  const firstName = name.trim().split(/\s+/)[0]
  const attention = rows.filter((row) => ['moreinforequested', 'returned', 'awaitingreconciliation'].includes(cleanStatus(row.status))).length
  const metrics = useMemo(() => statusGroups.map(({ label, icon, statuses }) => ({
    label,
    icon,
    count: rows.filter((row) => statuses.includes(cleanStatus(row.status))).length,
  })), [rows])
  const description = !canViewOwnRequests
    ? 'Your workspace is ready. Use the access available to you to get started.'
    : attention
    ? `${attention} request${attention === 1 ? '' : 's'} need something from you. The rest are moving.`
    : totalCount
      ? 'Your requests are moving through the organisation.'
      : 'Your requests and their progress will appear here.'
  const open = (request) => { onSelectRequest?.(request); onNavigate('employee', 'request-detail') }

  return <div className="employee-dashboard">
    <PageTitle
      eyebrow={[displayValue(currentUser?.department), displayValue(currentUser?.role)].filter(Boolean).join(' · ')}
      title={firstName ? `${greeting()}, ${firstName}` : 'Home'}
      description={description}
      style={{ display: 'block', marginBottom: 20, padding: 'clamp(26px, 3.2vw, 46px)', borderRadius: 30, background: 'var(--surface)', boxShadow: '0 14px 34px rgba(28,38,35,.075)' }}
    />

    {showInstall && <Surface className="employee-install-banner" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18, padding: '16px 20px', background: 'var(--mint-soft)', borderColor: 'var(--mint-soft)' }}>
      <span aria-hidden="true" className="employee-install-icon"><Icon name="plus" size={23} /></span>
      <div className="employee-install-copy"><b>Add 78 Requests to your home screen</b><p>1. iPhone: tap Share, then “Add to Home Screen”<br />2. Android: tap the menu, then “Install app”</p></div>
      <Button variant="secondary" onClick={dismissInstall}>Got it</Button>
    </Surface>}

    {canViewOwnRequests && <div className="employee-status-grid" aria-label="Request status summary">
      {metrics.map(({ label, icon, count }) => <div className="employee-status-card" key={label}>
        <span className="employee-status-icon"><Icon name={icon} size={22} /></span>
        <span className="employee-status-label">{label}</span>
        <strong>{count}</strong>
      </div>)}
    </div>}

    {canViewOwnRequests && <section className="employee-recent-panel" aria-labelledby="employee-recent-heading">
      <header className="employee-recent-heading">
        <h2 id="employee-recent-heading">Recent requests</h2>
        <Button variant="secondary" onClick={() => onNavigate('employee', 'requests')}>See all</Button>
      </header>
      <RequestListWorkspace
        requests={rows.slice(0, 5)}
        totalCount={totalCount}
        loading={loading}
        error={error}
        onMakeRequest={() => onNavigate('employee', 'make-request')}
        onOpenRequest={open}
        showPageTitle={false}
        showSummary={false}
        showSearch={false}
        showFooter={false}
        rowTypeLabel="Procurement"
        showMakeRequest={Boolean(currentUser?.permissions?.includes('submit_request'))}
        className="employee-recent-list"
      />
    </section>}
  </div>
}

export default EmployeeHomePage
