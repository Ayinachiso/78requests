import { useEffect, useMemo, useState } from 'react'
import { ChoiceChip, Metric, PageTitle, SearchInput, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import '../../styles/request-lists.css'

const states = ['Waiting for you', 'Approved', 'Rejected', 'More info requested', 'All']
const statusQuery = { Rejected: 'Rejected', 'More info requested': 'MoreInfoRequested' }

function isDelegatedApproval(item) {
  return Boolean(item?.viaDelegation || item?.onBehalfOfId || item?.onBehalfOfName || item?.isDelegated || item?.delegated || item?.delegationId || item?.delegator || item?.delegatedBy || item?.standingInFor || item?.coveringApprover || item?.delegation?.id || item?.delegation?.fromUserId)
}

// A request can still be InReview after this approver has approved their step.
// Use the decision history to build this user's Approved view instead of the
// request's overall status, which only changes when the whole chain is done.
async function requestsApprovedByUser(userId) {
  if (!userId) return []
  const firstPage = await workflowApi.requests({ page: 1, pageSize: 100 })
  const requests = apiItems(firstPage)
  const totalCount = Number(firstPage?.totalCount || requests.length)
  const pageCount = Math.ceil(totalCount / 100)
  if (pageCount > 1) {
    const remainingPages = await Promise.all(Array.from({ length: pageCount - 1 }, (_, index) =>
      workflowApi.requests({ page: index + 2, pageSize: 100 }),
    ))
    remainingPages.forEach((page) => requests.push(...apiItems(page)))
  }
  const decisions = await Promise.allSettled(requests.map(async (request) => {
    const requestId = request.id || request.requestId
    if (!requestId) return null
    const history = await workflowApi.approvalHistory(requestId)
    const steps = apiItems(history?.steps)
    const approvedByUser = steps.some((step) => apiItems(step.decisions).some((decision) => {
      const action = String(decision.action || '').toLowerCase()
      return action.includes('approv') && String(decision.actorId).toLowerCase() === String(userId).toLowerCase()
    }))
    return approvedByUser ? request : null
  }))
  return decisions.flatMap((decision) => decision.status === 'fulfilled' && decision.value ? [decision.value] : [])
}

function ApprovalsPage({ onNavigate, onSelectRequest, role = 'approver', currentUser }) {
  const [state, setState] = useState('Waiting for you')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState({ waiting: 0, visible: 0, approved: 0, returnedOrRejected: 0 })
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  const [summaryLoading, setSummaryLoading] = useState(isApiConfigured())
  const [hasDelegatedApprovals, setHasDelegatedApprovals] = useState(false)

  // Keep the summary independent from the selected tab. After a decision this page
  // remounts and reloads these counts from the API, so the numbers match the queue.
  useEffect(() => {
    if (!isApiConfigured()) { setSummary({ waiting: 0, visible: 0, approved: 0, returnedOrRejected: 0 }); setSummaryLoading(false); return undefined }
    let active = true
    setSummaryLoading(true)
    const count = (result) => result?.totalCount ?? result?.items?.length ?? (Array.isArray(result) ? result.length : 0)
    Promise.allSettled([
      workflowApi.pendingApprovals(),
      workflowApi.requests({ page: 1, pageSize: 100 }),
      requestsApprovedByUser(currentUser?.id),
      workflowApi.requests({ page: 1, pageSize: 100, status: 'Rejected' }),
      workflowApi.requests({ page: 1, pageSize: 100, status: 'MoreInfoRequested' }),
    ]).then(([pending, visible, approved, rejected, returned]) => {
      if (!active) return
      const failures = [pending, visible, approved, rejected, returned].some((result) => result.status === 'rejected')
      setSummary({
        waiting: pending.status === 'fulfilled' ? count(pending.value) : 0,
        visible: visible.status === 'fulfilled' ? count(visible.value) : 0,
        approved: approved.status === 'fulfilled' ? apiItems(approved.value).length : 0,
        returnedOrRejected: (rejected.status === 'fulfilled' ? count(rejected.value) : 0) + (returned.status === 'fulfilled' ? count(returned.value) : 0),
      })
      if (failures) setError((current) => current || 'Some approval totals could not be refreshed.')
    }).finally(() => { if (active) setSummaryLoading(false) })
    return () => { active = false }
  }, [currentUser?.id])

  useEffect(() => {
    if (!isApiConfigured()) { setRows([]); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    const fetchRows = ['Waiting for you', 'Assigned to you'].includes(state)
      ? workflowApi.pendingApprovals().then(async (result) => Promise.all(apiItems(result).map(async (step) => {
        try { return { ...(await workflowApi.request(step.requestId)), ...step } } catch { return step }
      }))).then((items) => {
        const delegated = items.filter(isDelegatedApproval)
        setHasDelegatedApprovals(delegated.length > 0)
        return state === 'Assigned to you' ? delegated : items
      })
      : state === 'Approved'
        ? requestsApprovedByUser(currentUser?.id)
      : workflowApi.requests({ page: 1, pageSize: 100, status: statusQuery[state] })
    Promise.resolve(fetchRows).then((result) => { if (active) { setRows(Array.isArray(result) ? result : apiItems(result)); setError('') } })
      .catch((requestError) => { if (active) { setRows([]); setError(requestError.message || 'Could not load approvals.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [state, currentUser?.id])
  const filtered = useMemo(() => rows.filter((row) => {
    return `${requestTitle(row)} ${requestReference(row)} ${row.requester || ''} ${row.category?.name || row.category || ''}`.toLowerCase().includes(search.toLowerCase())
  }), [rows, search])
  const open = (row) => { onSelectRequest?.({ ...row, id: row.requestId || row.id }); onNavigate(role, 'review-request') }
  const visibleStates = hasDelegatedApprovals ? [...states.slice(0, -1), 'Assigned to you', 'All'] : states
  const actingFor = Array.isArray(currentUser?.actingFor) ? currentUser.actingFor : []
  return <>
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={loading || summaryLoading ? 'Loading approvals…' : ''} type="loading" duration={0} />
    <PageTitle title="Approvals" description="Requests that reach you in the approval chain." />
    {actingFor.length > 0 && <Surface style={{ marginBottom: 14, padding: '12px 16px', background: 'var(--mint-soft)' }}><b style={{ font: '600 12px Inter,sans-serif' }}>You’re covering approvals for</b><span style={{ display: 'block', marginTop: 5, color: 'var(--muted)', font: '400 11px/1.5 Inter,sans-serif' }}>{actingFor.map((person) => [person.fullName || person.name || person.email, person.endsAt ? `until ${new Date(person.endsAt).toLocaleString()}` : ''].filter(Boolean).join(' ')).join(' · ')}</span></Surface>}
    <div className="workspace-grid-four" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12, marginBottom: 18 }}><Metric label="Waiting for you" value={summaryLoading ? '—' : summary.waiting} icon="◷" /><Metric label="Requests visible" value={summaryLoading ? '—' : summary.visible} icon="▤" /><Metric label="Approved" value={summaryLoading ? '—' : summary.approved} icon="✓" /><Metric label="Returned or rejected" value={summaryLoading ? '—' : summary.returnedOrRejected} icon="×" /></div>
    <Surface style={{ padding: 12 }}>
      <div className="approver-queue-toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search by person or item" /><div className="approver-state-tabs">{visibleStates.map((item) => <ChoiceChip key={item} active={state === item} onClick={() => setState(item)}>{item}</ChoiceChip>)}</div></div>
      <div style={{ display: 'grid', gap: 2, marginTop: 5 }}>{filtered.map((row) => <button key={row.stepId || row.id} type="button" className="dashboard-request-row" onClick={() => open(row)} style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 18px', alignItems: 'center', gap: 10, padding: '13px 10px', border: 0, borderRadius: 13, background: row.stepId ? 'var(--mint-soft)' : 'transparent', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 12, lineHeight: 1.4 }}>{requestTitle(row)}</b><span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 4, color: 'var(--muted)', fontSize: 10 }}>{requestReference(row)}{row.category?.name || row.category ? ` · ${row.category?.name || row.category}` : ''}{requestMoney(row) ? ` · ${requestMoney(row)}` : ''}</span>{isDelegatedApproval(row) && <small style={{ display: 'block', marginTop: 5, color: 'var(--ink)', font: '600 10px Inter,sans-serif' }}>Acting for {row.onBehalfOfName || row.delegator?.fullName || row.standingInFor || 'an approver'}{row.delegationEndsAt ? ` · until ${new Date(row.delegationEndsAt).toLocaleString()}` : ''}</small>}</span><b style={{ fontSize: 10, whiteSpace: 'nowrap' }}>{row.role || requestStatus(row)}</b><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}
        {!loading && !filtered.length && <div className="finance-empty-state">{error ? 'Approval data could not be loaded.' : 'No requests in this view yet.'}</div>}
      </div>
    </Surface>
  </>
}
export default ApprovalsPage
