import { useEffect, useMemo, useState } from 'react'
import { workflowApi } from '../services/workflowApi.js'
import { apiItems } from '../services/useApiResource.js'
import { requestMoney, requestReference, requestTitle } from '../services/requestPresentation.js'
import Icon from './Icon.jsx'
import { useDialogAccessibility } from './useDialogAccessibility.js'
import '../styles/request-detail-panel.css'

function statusKey(value) { return String(value || '').replace(/[^a-z]/gi, '').toLowerCase() }
function valueName(value) {
  if (typeof value === 'string') return value
  return value?.fullName || value?.name || value?.email || ''
}
function displayStatus(status) {
  const key = statusKey(status)
  if (['submitted', 'inreview', 'awaitingpurchaseorder'].includes(key)) return 'Pending'
  if (['moreinforequested', 'returned'].includes(key)) return 'Returned'
  if (['awaitingpayment', 'approved'].includes(key)) return 'Approved'
  if (['awaitingreconciliation', 'receiptsubmitted', 'awaitingdelivery'].includes(key)) return 'Paid'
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
function decisionActor(decision, position) {
  return decision?.actorName || valueName(decision?.actor) || decision?.name || position || 'Approver'
}
function approverAwayInfo(request, steps) {
  if (!['submitted', 'inreview', 'awaitingpurchaseorder'].includes(statusKey(request?.status))) return null
  const current = steps.find((step) => ['pending', 'inprogress'].includes(statusKey(step.status)) || (statusKey(step.status) === 'waiting' && step.position === request?.currentApprovalPosition))
  const assigned = current?.approver || current?.assignedTo || current?.assignee
  const awayUntil = current?.unavailableUntil || current?.approverUnavailableUntil || assigned?.unavailableUntil || request?.currentApproverUnavailableUntil
  const isAway = current?.isApproverAway || current?.approverIsAway || assigned?.isAwayNow || assigned?.availability === 'Unavailable' || Boolean(awayUntil)
  if (!isAway) return null
  const name = current?.approverName || current?.assignedToName || valueName(assigned) || request?.currentApproverName || 'The approver'
  return { name, until: friendlyDate(awayUntil) }
}

function RequestDetailPanel({ requestId, role = 'employee', currentUser, onClose, onNavigate }) {
  const [request, setRequest] = useState(null)
  const [steps, setSteps] = useState([])
  const [attachments, setAttachments] = useState([])
  const [purchaseOrder, setPurchaseOrder] = useState(null)
  const [financeDetails, setFinanceDetails] = useState(null)
  const [loading, setLoading] = useState(Boolean(requestId))
  const [error, setError] = useState('')
  const dialogRef = useDialogAccessibility({ onEscape: onClose })

  useEffect(() => {
    if (!requestId) { setLoading(false); setRequest(null); return undefined }
    let active = true
    setLoading(true)
    setError('')
    setRequest(null)
    setSteps([])
    setAttachments([])
    setPurchaseOrder(null)
    setFinanceDetails(null)

    workflowApi.request(requestId).then(async (details) => {
      if (!active) return
      setRequest(details)
      const work = [workflowApi.approvalHistory(requestId), workflowApi.attachments(requestId)]
      const status = statusKey(details.status)
      const hasPurchaseOrder = ['awaitingpayment', 'awaitingdelivery', 'completed'].includes(status)
      if (hasPurchaseOrder) work.push(workflowApi.requestPurchaseOrder(requestId))
      if (role === 'finance') work.push(workflowApi.financeDetails(requestId))
      const [historyResult, attachmentResult, ...optionalResults] = await Promise.allSettled(work)
      if (!active) return
      const history = historyResult.status === 'fulfilled' ? historyResult.value : null
      setSteps(Array.isArray(history?.steps) ? history.steps : apiItems(history))
      if (attachmentResult.status === 'fulfilled') setAttachments(apiItems(attachmentResult.value))
      if (hasPurchaseOrder) {
        const orderResult = optionalResults[0]
        if (orderResult?.status === 'fulfilled') setPurchaseOrder(orderResult.value)
      }
      if (role === 'finance') {
        const financeResult = optionalResults[optionalResults.length - 1]
        if (financeResult?.status === 'fulfilled') setFinanceDetails(financeResult.value)
      }
    }).catch((loadError) => {
      if (active) setError(loadError?.message || 'Request details could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId, role])

  const timeline = useMemo(() => {
    if (!request) return []
    const requester = valueName(request.requester) || 'Requester'
    const ownRequest = currentUser && (
      (request.requesterId && currentUser.id && request.requesterId === currentUser.id) ||
      (requester && currentUser.fullName && requester === currentUser.fullName)
    )
    const items = [{ kind: 'submitted', title: 'Submitted', description: ownRequest ? 'You sent the request' : `${requester} sent the request`, date: friendlyDate(request.createdAt), complete: true }]
    steps.forEach((step) => {
      const decisions = Array.isArray(step.decisions) ? step.decisions : []
      const latest = decisions[decisions.length - 1]
      const status = String(step.status || 'Waiting')
      const key = statusKey(status)
      const isCurrent = ['pending', 'inprogress'].includes(key) || (key === 'waiting' && step.position === request.currentApprovalPosition)
      const isWaiting = key === 'waiting' && !isCurrent
      const isComplete = ['approved', 'skipped', 'moreinforequested', 'rejected'].includes(key)
      const description = latest
        ? `${decisionActor(latest, step.position)} · ${actionLabel(latest.action)}`
        : isCurrent ? 'Waiting for this approval' : isWaiting ? 'Waiting' : ''
      items.push({ kind: 'approval', title: step.position || `Approval ${step.stepOrder || ''}`, description, date: latest ? friendlyTime(latest.createdAt) : '', complete: isComplete, current: isCurrent, status: isWaiting ? 'Waiting' : isCurrent && key === 'waiting' ? 'Pending' : status })
    })
    if (request.currentApprovalPosition && !items.some((item) => item.current)
      && ['submitted', 'inreview', 'awaitingpurchaseorder'].includes(statusKey(request.status))) {
      items.push({ kind: 'approval-current', title: request.currentApprovalPosition, description: 'Waiting for this approval', current: true })
    }
    const status = statusKey(request.status)
    if (['awaitingpayment', 'awaitingreconciliation', 'receiptsubmitted', 'refunddue', 'awaitingdelivery', 'completed'].includes(status)) {
      const paid = ['awaitingreconciliation', 'receiptsubmitted', 'refunddue', 'awaitingdelivery', 'completed'].includes(status)
      items.push({ kind: 'finance', title: 'Finance Officer', description: paid ? 'Payment recorded' : 'Pays from Bank78', complete: paid, current: !paid, status: paid ? 'Paid' : 'Pending' })
    }
    if (status === 'awaitingreconciliation') items.push({ kind: 'receipt', title: 'Requester uploads the receipt', description: 'Finance checks it', current: true })
    if (status === 'receiptsubmitted') items.push({ kind: 'receipt', title: 'Finance checks the receipt', description: 'Receipt submitted', current: true })
    if (status === 'awaitingdelivery') items.push({ kind: 'delivery', title: 'Requester confirms delivery', description: 'Confirm the order arrived', current: true })
    if (status === 'refunddue') items.push({ kind: 'refund', title: 'Finance confirms the refund', description: 'Waiting for Finance', current: true })
    if (status === 'completed') items.push({ kind: 'complete', title: 'Completed', description: 'Request closed', complete: true })
    return items
  }, [request, steps, currentUser])

  const updates = useMemo(() => {
    if (!request) return []
    const requester = valueName(request.requester) || 'Requester'
    const ownRequest = currentUser && ((request.requesterId && currentUser.id && request.requesterId === currentUser.id) || (currentUser.fullName && requester === currentUser.fullName))
    const events = [{ date: request.createdAt, label: ownRequest ? 'You sent the request' : `${requester} sent the request` }]
    steps.forEach((step) => (Array.isArray(step.decisions) ? step.decisions : []).forEach((decision) => {
      events.push({ date: decision.createdAt, label: `${decisionActor(decision, step.position)} ${actionLabel(decision.action)}` })
    }))
    return events.filter((item) => item.date).sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [request, steps, currentUser])

  const away = approverAwayInfo(request, steps)
  const displayCategory = request?.category?.name || request?.category
  const displayDepartment = request?.department?.name || request?.department
  const paidTo = request?.paidTo || request?.paymentDestination || request?.payment?.paidTo || financeDetails?.paidTo || financeDetails?.paymentDestination
  const status = displayStatus(request?.status)
  const statusTone = ['approved', 'paid', 'completed'].includes(statusKey(status)) ? 'success'
    : ['returned', 'refunddue'].includes(statusKey(status)) ? 'attention'
      : ['rejected'].includes(statusKey(status)) ? 'danger' : 'neutral'
  const requestContext = away ? `${away.name} is away. Waiting for them` : request?.currentApproverName
    ? `Waiting for ${request.currentApproverName}`
    : request?.currentApprovalPosition ? `Waiting for ${request.currentApprovalPosition}`
      : statusKey(request?.status) === 'awaitingpayment' ? 'With Finance'
        : statusKey(request?.status) === 'awaitingreconciliation' ? 'Add your receipt'
          : statusKey(request?.status) === 'awaitingdelivery' ? 'Confirm delivery' : ''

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
            {purchaseOrder && <section className="request-detail-section request-detail-order"><h2>Purchase order</h2><p>{[purchaseOrder.poNumber, purchaseOrder.vendorName, purchaseOrder.status].filter(Boolean).join(' · ')}</p></section>}

            <section className="request-detail-section request-detail-timeline-section">
              <h2>Where it is now</h2>
              {timeline.length ? <ol className="request-detail-timeline">{timeline.map((item, index) => <li key={`${item.kind}-${index}`} className={`${item.complete ? 'is-complete' : ''}${item.current ? ' is-current' : ''}${item.status === 'Waiting' ? ' is-waiting' : ''}`}>
                <span className="request-detail-timeline-mark">{item.complete ? <Icon name="check" size={14} /> : item.current ? <i /> : null}</span>
                <span className="request-detail-timeline-copy"><b>{item.title}</b><small>{item.description}</small>{item.date && <small>{item.date}</small>}</span>
              </li>)}</ol> : <p className="request-detail-muted">Approval steps are not available yet.</p>}
            </section>

            <section className="request-detail-section request-detail-updates">
              <h2>Updates</h2>
              {updates.length ? <ul>{updates.map((event, index) => <li key={`${event.date}-${index}`}><time>{friendlyTime(event.date)}</time><span>{event.label}</span></li>)}</ul> : <p className="request-detail-muted">No updates have been recorded yet.</p>}
            </section>
            {attachments.length > 0 && <section className="request-detail-section"><h2>Documents</h2><ul className="request-detail-documents">{attachments.map((file, index) => <li key={file.id || index}>{file.fileName || file.name || 'Attachment'}</li>)}</ul></section>}
            {role === 'employee' && statusKey(request.status) === 'awaitingreconciliation' && <button className="request-detail-action" type="button" onClick={() => { onClose?.(); onNavigate?.('employee', 'receipt') }}>Add your receipt</button>}
          </div>}
    </aside>
  </div>
}

export default RequestDetailPanel
