import { useEffect, useMemo, useState } from 'react'
import { workflowApi } from '../services/workflowApi.js'
import { apiItems } from '../services/useApiResource.js'
import { requestMoney, requestReference, requestTitle } from '../services/requestPresentation.js'
import Icon from './Icon.jsx'
import { useDialogAccessibility } from './useDialogAccessibility.js'
import MakeRequestPage from '../pages/employee/MakeRequestPage.jsx'
import RequestAttachmentPreview from './RequestAttachmentPreview.jsx'
import RequestRefundsPanel from './RequestRefundsPanel.jsx'
import RequestReceiptsPanel from './RequestReceiptsPanel.jsx'
import RequestTopUpPanel from './RequestTopUpPanel.jsx'
import { Notice } from './ProcurementUI.jsx'
import '../styles/request-detail-panel.css'

function statusKey(value) { return String(value || '').replace(/[^a-z]/gi, '').toLowerCase() }
function valueName(value) {
  if (typeof value === 'string') return value
  return value?.fullName || value?.name || value?.email || ''
}
function displayStatus(status) {
  const key = statusKey(status)
  if (['submitted', 'inreview'].includes(key)) return 'Pending'
  if (['moreinforequested', 'returned'].includes(key)) return 'Returned'
  if (['awaitingpayment', 'approved'].includes(key)) return 'Approved'
  if (['awaitingreconciliation', 'receiptsubmitted', 'reconciled', 'closed', 'completed'].includes(key)) return 'Paid'
  if (key === 'refunddue') return 'Refund due'
  return String(status || 'Pending').replace(/([a-z])([A-Z])/g, '$1 $2')
}
function actionLabel(action) {
  const key = statusKey(action)
  if (key.includes('approve')) return 'approved it'
  if (key.includes('reject')) return 'rejected it'
  if (key.includes('return') || key.includes('moreinfo')) return 'asked for changes'
  if (key.includes('cancel')) return 'cancelled it'
  return String(action || 'updated the request').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
}
function friendlyDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}
function friendlyTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}
function decisionActor(decision, role) {
  return decision?.actorName || valueName(decision?.actor) || decision?.name || role || 'Approver'
}
function approverAwayInfo(request, steps) {
  if (!['submitted', 'inreview'].includes(statusKey(request?.status))) return null
  const current = steps.find((step) => ['pending', 'inprogress'].includes(statusKey(step.status)) || (statusKey(step.status) === 'waiting' && step.role === request?.currentApprovalRole))
  const assigned = current?.approver || current?.assignedTo || current?.assignee
  const awayUntil = current?.unavailableUntil || current?.approverUnavailableUntil || assigned?.unavailableUntil || request?.currentApproverUnavailableUntil
  const isAway = current?.isApproverAway || current?.approverIsAway || assigned?.isAwayNow || assigned?.availability === 'Unavailable' || Boolean(awayUntil)
  if (!isAway) return null
  const name = current?.approverName || current?.assignedToName || valueName(assigned) || request?.currentApproverName || 'The approver'
  return { name, until: friendlyDate(awayUntil) }
}
function currentApproverInfo(request, steps, waitingOn) {
  const current = steps.find((step) => ['pending', 'inprogress'].includes(statusKey(step.status))
    || (statusKey(step.status) === 'waiting' && step.role === request?.currentApprovalRole))
  const person = request?.currentApprover || request?.assignedApprover || current?.approver || current?.assignedTo || current?.assignee || current?.approvers?.[0] || waitingOn?.people?.[0]
  return {
    name: request?.currentApproverName || current?.approverName || current?.assignedToName || valueName(person) || waitingOn?.people?.[0]?.fullName || '',
    email: request?.currentApproverEmail || person?.email || waitingOn?.people?.[0]?.email || '',
  }
}

function RequestDetailPanel({ requestId, role = 'employee', currentUser, onClose, onNavigate, onSelectRequest, onRequestMutation }) {
  const [request, setRequest] = useState(null)
  const [steps, setSteps] = useState([])
  const [activity, setActivity] = useState([])
  const [waitingOn, setWaitingOn] = useState(null)
  const [attachments, setAttachments] = useState([])
  const [attachmentPreview, setAttachmentPreview] = useState(null)
  const [financeDetails, setFinanceDetails] = useState(null)
  const [editingReturned, setEditingReturned] = useState(false)
  const [resubmissionSaved, setResubmissionSaved] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(Boolean(requestId))
  const [error, setError] = useState('')
  const dialogRef = useDialogAccessibility({ onEscape: () => editingReturned ? setEditingReturned(false) : onClose?.() })

  useEffect(() => {
    if (!requestId) { setLoading(false); setRequest(null); return undefined }
    let active = true
    setLoading(true)
    setError('')
    setRequest(null)
    setSteps([])
    setActivity([])
    setWaitingOn(null)
    setAttachments([])
    setFinanceDetails(null)

    workflowApi.request(requestId).then(async (details) => {
      if (!active) return
      setRequest(details)
      const work = [workflowApi.approvalHistory(requestId), workflowApi.attachments(requestId), workflowApi.timeline(requestId)]
      if (role === 'finance') work.push(workflowApi.financeDetails(requestId))
      const [historyResult, attachmentResult, ...optionalResults] = await Promise.allSettled(work)
      if (!active) return
      const history = historyResult.status === 'fulfilled' ? historyResult.value : null
      setSteps(Array.isArray(history?.steps) ? history.steps : apiItems(history))
      if (attachmentResult.status === 'fulfilled') setAttachments(apiItems(attachmentResult.value))
      const timelineResult = optionalResults[0]
      if (timelineResult?.status === 'fulfilled') {
        setActivity(apiItems(timelineResult.value?.events))
        setWaitingOn(timelineResult.value?.waitingOn || null)
      }
      if (role === 'finance') {
        const financeResult = optionalResults[1]
        if (financeResult?.status === 'fulfilled') setFinanceDetails(financeResult.value)
      }
    }).catch((loadError) => {
      if (active) setError(loadError?.message || 'Request details could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId, role, refreshKey])

  const timeline = useMemo(() => {
    if (!request) return []
    const requester = valueName(request.requester) || 'Requester'
    const ownRequest = currentUser && (
      (request.requesterId && currentUser.id && request.requesterId === currentUser.id) ||
      (requester && currentUser.fullName && requester === currentUser.fullName)
    )
    const items = [{ kind: 'submitted', title: 'Submitted', description: ownRequest ? 'You sent the request' : `${requester} sent the request`, date: friendlyDate(request.createdAt), complete: true }]
    const route = Array.isArray(request.approvalRoute) ? request.approvalRoute : steps
    route.forEach((step) => {
      const decisions = Array.isArray(step.decisions) ? step.decisions : []
      const latest = decisions[decisions.length - 1]
      const status = String(step.status || 'Waiting')
      const key = statusKey(status)
      const isCurrent = ['pending', 'inprogress'].includes(key) || (key === 'waiting' && step.role === request.currentApprovalRole)
      const isWaiting = key === 'waiting' && !isCurrent
      const isComplete = ['approved', 'skipped', 'moreinforequested', 'rejected'].includes(key)
      const decidedBy = step.decidedBy || null
      const actorName = latest?.actorName || decidedBy?.fullName || decisionActor(latest, step.role)
      const actorEmail = latest?.actorEmail || decidedBy?.email || ''
      const approvers = Array.isArray(step.approvers) ? step.approvers : []
      const peopleText = approvers.map((person) => {
        const name = person.fullName || person.name || person.email || 'Approver'
        const email = person.email && person.email !== name ? ` · ${person.email}` : ''
        const cover = person.standingInFor ? ` (covering ${person.standingInFor})` : ''
        const away = person.away ? ' · away' : ''
        return `${name}${email}${cover}${away}`
      }).join('; ')
      const description = latest || decidedBy
        ? `${actorName}${actorEmail ? ` · ${actorEmail}` : ''} · ${actionLabel(latest?.action || status)}`
        : peopleText || (isCurrent ? 'Waiting for this approval' : isWaiting ? 'Waiting' : '')
      items.push({ kind: 'approval', title: step.role || `Approval ${step.stepOrder || ''}`, description, date: latest ? friendlyTime(latest.createdAt) : step.decidedAt ? friendlyTime(step.decidedAt) : '', complete: isComplete, current: isCurrent, status: isWaiting ? 'Waiting' : isCurrent && key === 'waiting' ? 'Pending' : status })
    })
    if (request.currentApprovalRole && !items.some((item) => item.current)
      && ['submitted', 'inreview'].includes(statusKey(request.status))) {
      items.push({ kind: 'approval-current', title: request.currentApprovalRole, description: 'Waiting for this approval', current: true })
    }
    const status = statusKey(request.status)
    if (['awaitingpayment', 'awaitingreconciliation', 'receiptsubmitted', 'refunddue', 'reconciled', 'closed', 'completed'].includes(status)) {
      const paid = ['awaitingreconciliation', 'receiptsubmitted', 'refunddue', 'reconciled', 'closed', 'completed'].includes(status)
      items.push({ kind: 'finance', title: 'Finance Officer', description: paid ? 'Payment recorded' : 'Pays from Bank78', complete: paid, current: !paid, status: paid ? 'Paid' : 'Pending' })
    }
    if (status === 'awaitingreconciliation') items.push({ kind: 'receipt', title: 'Requester uploads the receipt', description: 'Finance checks it', current: true })
    if (status === 'receiptsubmitted') items.push({ kind: 'receipt', title: 'Finance checks the receipt', description: 'Receipt submitted', current: true })
    if (status === 'refunddue') items.push({ kind: 'refund', title: 'Finance confirms the refund', description: 'Waiting for Finance', current: true })
    if (['reconciled', 'closed', 'completed'].includes(status)) items.push({ kind: 'complete', title: 'Completed', description: 'Request closed', complete: true })
    return items
  }, [request, steps, currentUser])

  const updates = useMemo(() => {
    if (!request) return []
    const requester = valueName(request.requester) || 'Requester'
    const ownRequest = currentUser && ((request.requesterId && currentUser.id && request.requesterId === currentUser.id) || (currentUser.fullName && requester === currentUser.fullName))
    if (activity.length) return activity.map((event) => ({
      date: event.at,
      label: event.text || event.action || 'Request updated',
      actor: event.by?.fullName || '',
      email: event.by?.email || '',
      reason: event.reason || '',
      stage: event.stage || '',
    }))
    const events = [{ date: request.createdAt, label: ownRequest ? 'You sent the request' : `${requester} sent the request` }]
    steps.forEach((step) => (Array.isArray(step.decisions) ? step.decisions : []).forEach((decision) => {
      events.push({ date: decision.createdAt, label: `${decisionActor(decision, step.role)} ${actionLabel(decision.action)}` })
    }))
    return events.filter((item) => item.date).sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [request, steps, currentUser, activity])

  const away = approverAwayInfo(request, steps)
  const currentApprover = currentApproverInfo(request, steps, waitingOn)
  const latestRejection = [...steps].reverse().flatMap((step) => [...(Array.isArray(step.decisions) ? step.decisions : [])].reverse().map((decision) => ({ ...decision, stage: step.role || step.stage }))).find((decision) => /reject/i.test(String(decision.action || '')) && (decision.reason || decision.comment))
  const rejectionReason = request?.lastDecision?.reason || latestRejection?.reason || latestRejection?.comment
  const displayCategory = request?.category?.name || request?.category
  const displayDepartment = request?.department?.name || request?.department
  const paidTo = request?.paidTo || request?.paymentDestination || request?.payment?.paidTo || financeDetails?.paidTo || financeDetails?.paymentDestination
  const status = displayStatus(request?.status)
  const statusTone = ['approved', 'paid', 'completed'].includes(statusKey(status)) ? 'success'
    : ['returned', 'refunddue'].includes(statusKey(status)) ? 'attention'
      : ['rejected'].includes(statusKey(status)) ? 'danger' : 'neutral'
  const requestContext = away ? `${away.name} is away. Waiting for them${currentApprover.email ? ` · ${currentApprover.email}` : ''}` : currentApprover.name
    ? `Waiting for ${currentApprover.name}${currentApprover.email ? ` · ${currentApprover.email}` : ''}`
    : request?.currentApprovalRole ? `Waiting for ${request.currentApprovalRole}`
      : statusKey(request?.status) === 'awaitingpayment' ? 'With Finance'
        : statusKey(request?.status) === 'awaitingreconciliation' ? 'Add your receipt'
          : ''

  const isRequester = Boolean(request?.requesterId && currentUser?.id
    && String(request.requesterId).toLowerCase() === String(currentUser.id).toLowerCase())
  const canEditAndResubmit = isRequester && currentUser?.permissions?.includes('submit_request') && (
    statusKey(request?.status) === 'moreinforequested'
    || (statusKey(request?.status) === 'rejected' && Boolean(request?.canResubmit))
  )

  const openAttachment = async (file) => {
    if (!file?.id || !requestId) return
    setError('')
    try {
      const blob = await workflowApi.downloadAttachment(requestId, file.id)
      setAttachmentPreview({ file, blob })
    } catch (downloadError) {
      setError(downloadError.message || 'This file could not be opened.')
    }
  }

  if (editingReturned && request) {
    return <MakeRequestPage
      role={role}
      resubmitRequest={request}
      onClose={() => {
        setEditingReturned(false)
        if (resubmissionSaved) {
          setResubmissionSaved(false)
          setRefreshKey((current) => current + 1)
        }
      }}
      onResubmitted={(updatedRequest) => {
        setRequest(updatedRequest)
        setResubmissionSaved(true)
        onRequestMutation?.()
      }}
    />
  }

  return <div className="request-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.() }}>
    <aside ref={dialogRef} tabIndex={-1} className="request-detail-panel" role="dialog" aria-modal="true" aria-label="Request details">
      <header className="request-detail-panel-header">
        <p>{request ? requestReference(request) : 'Request details'}</p>
        <button type="button" className="request-detail-close" aria-label="Close request details" onClick={onClose}><Icon name="close" size={20} /></button>
      </header>
      {loading ? <div className="request-detail-state" role="status">Loading request details…</div>
        : error || !request ? <div className="request-detail-state" role="alert">{error || 'Request details are unavailable.'}</div>
          : <div className="request-detail-content">
            <span className="request-detail-type-pill">Procurement</span>
            <h1 id="request-detail-title">{requestTitle(request)}</h1>
            <div className="request-detail-status-line"><span className={`request-detail-status-badge is-${statusTone}`}><i aria-hidden="true" />{status}</span>{requestContext && <span>{requestContext}</span>}</div>
            {request.aboveCategoryThreshold && <Notice>This request is above the category’s configured amount bands. It follows the highest approval route set for that category.</Notice>}
            {error && <p role="alert" className="request-detail-state request-detail-inline-error">{error}</p>}
            {canEditAndResubmit && <button className="request-detail-action" type="button" onClick={() => setEditingReturned(true)}>Edit and resubmit request</button>}
            {isRequester && statusKey(request.status) === 'rejected' && !request.canResubmit && <div className="request-away-notice"><b>This request was rejected</b><span>The approver closed this request without allowing a resubmission. Ask them if it should be reopened.</span></div>}
            {rejectionReason && <div className={`request-away-notice request-last-decision is-${statusKey(request?.lastDecision?.action || latestRejection?.action || 'reject')}`}><b>Why it was rejected{request?.lastDecision?.stage || latestRejection?.stage ? ` · ${request?.lastDecision?.stage || latestRejection?.stage}` : ''}</b><span>{rejectionReason}</span><small>{request?.lastDecision?.by || latestRejection?.actorName || latestRejection?.actor?.fullName || 'Approver'}{(request?.lastDecision?.byEmail || latestRejection?.actorEmail || latestRejection?.actor?.email) ? ` · ${request?.lastDecision?.byEmail || latestRejection?.actorEmail || latestRejection?.actor?.email}` : ''}{(request?.lastDecision?.at || latestRejection?.createdAt) ? ` · ${friendlyTime(request?.lastDecision?.at || latestRejection?.createdAt)}` : ''}</small></div>}
            {away && <div className="request-away-notice"><b>{away.name} is away{away.until ? ` until ${away.until}` : ''}</b><span>Your request waits for them. If it’s urgent, ask your Team Lead or your admin to set a cover.</span></div>}

            <div className="request-detail-facts">
              <div><span>Amount</span><b>{requestMoney(request) || '—'}</b></div>
              <div><span>Category</span><b>{displayCategory || '—'}</b></div>
              {displayDepartment && <div><span>Department</span><b>{displayDepartment}</b></div>}
              {paidTo && <div className="request-detail-fact-wide"><span>Paid to</span><b>{paidTo}</b></div>}
            </div>

            {(request.justification || request.description) && <section className="request-detail-section request-detail-why">
              <h2>Why you asked</h2>
              {request.justification && <p>{request.justification}</p>}
              {request.description && request.description !== request.justification && <p>{request.description}</p>}
            </section>}
            {request.items?.length > 0 && <section className="request-detail-section">
              <h2>Items</h2>
              <div className="request-detail-items">{request.items.map((item, index) => <div key={item.id || index}><b>{item.itemName}</b><span>{item.quantity} × {item.unitPrice}</span>{item.specifications && <small>{item.specifications}</small>}</div>)}</div>
            </section>}

            <section className="request-detail-section request-detail-timeline-section">
              <h2>Where it is now</h2>
              {waitingOn && <div className="request-detail-waiting"><b>Waiting on {waitingOn.stage}</b>{waitingOn.people?.map((person) => <span key={person.id}>{person.fullName}{person.email ? ` · ${person.email}` : ''}{person.standingInFor ? ` · covering ${person.standingInFor}` : ''}{person.away ? ' · away' : ''}</span>)}{waitingOn.since && <small>Since {friendlyTime(waitingOn.since)}</small>}</div>}
              {timeline.length ? <ol className="request-detail-timeline">{timeline.map((item, index) => <li key={`${item.kind}-${index}`} className={`${item.complete ? 'is-complete' : ''}${item.current ? ' is-current' : ''}${item.status === 'Waiting' ? ' is-waiting' : ''}`}>
                <span className="request-detail-timeline-mark">{item.complete ? <Icon name="check" size={14} /> : item.current ? <i /> : null}</span>
                <span className="request-detail-timeline-copy"><b>{item.title}</b><small>{item.description}</small>{item.date && <small>{item.date}</small>}</span>
              </li>)}</ol> : <p className="request-detail-muted">Approval steps are not available yet.</p>}
            </section>

            <section className="request-detail-section request-detail-updates">
              <h2>Updates</h2>
              {updates.length ? <ul>{updates.map((event, index) => <li key={`${event.date}-${index}`}><time>{friendlyTime(event.date)}</time><span>{event.label}{event.reason && <small className="request-detail-event-reason">Reason: {event.reason}</small>}{event.actor && <small className="request-detail-event-actor">{event.actor}{event.email ? ` · ${event.email}` : ''}{event.stage ? ` · ${event.stage}` : ''}</small>}</span></li>)}</ul> : <p className="request-detail-muted">No updates have been recorded yet.</p>}
            </section>
            {attachments.length > 0 && <section className="request-detail-section"><h2>Documents</h2><ul className="request-detail-documents">{attachments.map((file, index) => <li key={file.id || index}><span>{file.fileName || file.name || 'Attachment'}{file.contentType && <small>{file.contentType}</small>}</span><button type="button" onClick={() => openAttachment(file)}>View</button></li>)}</ul></section>}
            <RequestRefundsPanel request={request} currentUser={currentUser} onMutation={() => { setRefreshKey((current) => current + 1); onRequestMutation?.() }} />
            <RequestReceiptsPanel requestId={requestId} currency={request.currency} refreshKey={refreshKey} />
            <RequestTopUpPanel request={request} currentUser={currentUser} role={role} onSelectRequest={onSelectRequest} onNavigate={onNavigate} onClose={onClose} onMutation={() => { setRefreshKey((current) => current + 1); onRequestMutation?.() }} />
            {isRequester && currentUser?.permissions?.includes('upload_receipts') && statusKey(request.status) === 'awaitingreconciliation' && <button className="request-detail-action" type="button" onClick={() => { onClose?.(); onNavigate?.(role, 'receipt') }}>Add your receipt</button>}
          </div>}
    </aside>
    {attachmentPreview && <RequestAttachmentPreview attachment={attachmentPreview.file} blob={attachmentPreview.blob} onClose={() => setAttachmentPreview(null)} />}
  </div>
}

export default RequestDetailPanel
