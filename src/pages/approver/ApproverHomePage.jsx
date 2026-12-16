import { useEffect, useMemo, useState } from 'react'
import { Button, PageTitle, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import Avatar from '../../components/Avatar.jsx'
import Icon from '../../components/Icon.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney } from '../../services/requestPresentation.js'
import { ageInDays, categoryOf, decisionTimeLabel, requesterOf, requestsDecidedByUser, requestIdOf, titleOf, waitingLabel, waitingSince } from './approverDashboardUtils.js'
import ApproverFilterMenu from './ApproverFilterMenu.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import '../../styles/approver-dashboard.css'

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

function userLabel(value) {
  if (typeof value === 'string') return value
  return value?.name || value?.label || value?.title || ''
}

function ActivityMetric({ label, value, icon }) {
  return <article className="approver-activity-metric">
    <span className="approver-metric-icon"><Icon name={icon} size={21} /></span>
    <span>{label}</span>
    <strong>{value}</strong>
  </article>
}

function ApprovalRow({ item, onClick, kind = 'waiting', now }) {
  const person = requesterOf(item)
  const amount = requestMoney(item)
  const label = kind === 'recent' ? item.decisionKind || 'Approved' : waitingLabel(item, now)
  return <button type="button" className={`approver-dashboard-row ${kind === 'recent' ? 'is-recent' : ''}`} onClick={() => onClick(item)}>
    <span className="approver-row-avatar"><Avatar name={person || '78 Requests'} size={40} color="var(--mint-soft)" /></span>
    <span className="approver-row-copy">
      <b>{titleOf(item)}</b>
      <span className="approver-row-meta"><i>Procurement</i>{person && <span>{person}</span>}{amount && amount !== '-' && <strong>{amount}</strong>}</span>
    </span>
    <span className="approver-row-context">
      {kind === 'recent' ? <StatusPill>{label}</StatusPill> : <b>{label}</b>}
      {kind === 'recent' && <small>{decisionTimeLabel(item.decisionAt || item.updatedAt || item.createdAt, now)}</small>}
    </span>
    <Icon name="arrow" size={18} />
  </button>
}

function ApproverHomePage({ onNavigate, onSelectRequest, currentUser, role = 'approver' }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-approver') !== 'true' } catch { return true } })
  const [waiting, setWaiting] = useState([])
  const [decisions, setDecisions] = useState([])
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  const [selectedCategories, setSelectedCategories] = useState(() => new Set())
  const [now] = useState(() => Date.now())

  useEffect(() => {
    if (!isApiConfigured()) { setWaiting([]); setDecisions([]); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    Promise.allSettled([
      workflowApi.pendingApprovals(),
      requestsDecidedByUser(currentUser?.id),
    ]).then(async ([pendingResult, decisionsResult]) => {
      if (!active) return
      const steps = pendingResult.status === 'fulfilled' ? apiItems(pendingResult.value) : []
      const enriched = await Promise.all(steps.map(async (step) => {
        const id = step.requestId || step.RequestId || step.request?.id || step.request?.requestId
        if (!id) return step
        try { return { ...(await workflowApi.request(id)), ...step, id, requestId: id } }
        catch { return { ...step, id, requestId: id } }
      }))
      setWaiting(enriched)
      setDecisions(decisionsResult.status === 'fulfilled' ? decisionsResult.value : [])
      const failures = [pendingResult, decisionsResult].filter((result) => result.status === 'rejected')
      setError(failures.length ? 'Some approval activity could not be refreshed.' : '')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [currentUser?.id])

  const categories = useMemo(() => [...new Set(waiting.map(categoryOf).filter(Boolean))].sort().map((value) => ({ value, label: value })), [waiting])
  const visibleWaiting = useMemo(() => waiting
    .filter((item) => !selectedCategories.size || selectedCategories.has(categoryOf(item)))
    .sort((a, b) => new Date(waitingSince(b) || 0) - new Date(waitingSince(a) || 0)), [waiting, selectedCategories])
  const approvedCount = decisions.filter((item) => item.decisionKind === 'Approved').length
  const sentBackCount = decisions.filter((item) => item.decisionKind === 'Sent back').length
  const rejectedCount = decisions.filter((item) => item.decisionKind === 'Rejected').length
  const oldestDays = waiting.reduce((longest, item) => Math.max(longest, ageInDays(waitingSince(item), now)), 0)
  const firstName = (currentUser?.fullName || currentUser?.name || '').trim().split(/\s+/)[0]
  const department = userLabel(currentUser?.department)
  const roleName = userLabel(currentUser?.role)
  const context = [department, roleName].filter(Boolean).join(' · ')
  const intro = loading
    ? 'Loading your approval queue…'
    : waiting.length
      ? `${waiting.length} request${waiting.length === 1 ? ' is' : 's are'} waiting for your decision.${oldestDays ? ` One has waited ${oldestDays} ${oldestDays === 1 ? 'day' : 'days'}.` : ''}`
      : 'No requests are waiting for your decision.'
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-approver', 'true') } catch { /* Keep this dismissal for the current session. */ } }
  const openForReview = (item) => { onSelectRequest?.({ ...item, id: requestIdOf(item) }); onNavigate(role, 'review-request') }
  const openDetails = (item) => { onSelectRequest?.({ ...item, id: requestIdOf(item) }); onNavigate(role, 'request-detail') }
  const toggleCategory = (value) => setSelectedCategories((current) => {
    const next = new Set(current)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    return next
  })
  const recent = decisions.slice(0, 3)

  return <div className="approver-dashboard">
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <PageTitle eyebrow={context || (role === 'compliance' ? 'Compliance Officer' : 'Approver')} title={firstName ? `${greeting()}, ${firstName}` : 'Your approvals'} description={intro} actions={<Button onClick={() => onNavigate(role, 'approvals')} icon={<Icon name="requests" size={18} />}>See pending requests</Button>} />

    {showInstall && <Surface className="employee-install-banner approver-install-banner">
      <span className="approver-install-icon" aria-hidden="true"><Icon name="plus" size={23} /></span>
      <div className="approver-install-copy"><b>Add 78 Requests to your home screen</b><p>1. iPhone: tap Share, then “Add to Home Screen”<br />2. Android: tap the menu, then “Install app”</p></div>
      <Button variant="secondary" onClick={dismissInstall}>Got it</Button>
    </Surface>}

    <section className="approver-activity-grid" aria-label="Approval activity">
      <ActivityMetric label="Waiting for you" value={loading ? '—' : waiting.length} icon="clock" />
      <ActivityMetric label="You approved" value={loading ? '—' : approvedCount} icon="check" />
      <ActivityMetric label="Sent back" value={loading ? '—' : sentBackCount} icon="bell" />
      <ActivityMetric label="Rejected" value={loading ? '—' : rejectedCount} icon="close" />
    </section>

    <div className="approver-dashboard-panels">
      <Surface className="approver-queue-panel">
        <div className="approver-panel-heading"><h2>Waiting for you</h2><Button variant="secondary" onClick={() => onNavigate(role, 'approvals')}>See all</Button></div>
        <div className="approver-queue-toolbar">
          <ApproverFilterMenu options={categories} selected={selectedCategories} onToggle={toggleCategory} onClear={() => setSelectedCategories(new Set())} />
          {currentUser?.permissions?.includes('submit_request') && <Button variant="secondary" onClick={() => onNavigate(role, 'make-request')} icon="＋">Make a request</Button>}
        </div>
        {loading && <p role="status" className="approver-dashboard-empty">Loading requests…</p>}
        {!loading && visibleWaiting.length > 0 && <div className="approver-dashboard-list">{visibleWaiting.slice(0, 4).map((item) => <ApprovalRow key={item.stepId || item.id} item={item} onClick={openForReview} now={now} />)}</div>}
        {!loading && !visibleWaiting.length && <p className="approver-dashboard-empty">{waiting.length ? 'No requests match these categories.' : 'No requests are waiting for you right now.'}</p>}
      </Surface>

      <Surface className="approver-recent-panel">
        <div className="approver-panel-heading"><h2>Decided recently</h2></div>
        {recent.length > 0
          ? <div className="approver-dashboard-list">{recent.map((item) => <ApprovalRow key={item.decisionId || item.id} item={item} kind="recent" onClick={openDetails} now={now} />)}</div>
          : <p className="approver-dashboard-empty">{loading ? 'Loading your recent decisions…' : 'Your recent decisions will appear here.'}</p>}
      </Surface>
    </div>
  </div>
}

export default ApproverHomePage
