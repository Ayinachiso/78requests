import { useEffect, useRef, useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { dateTime, requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'
import RequestAttachmentPreview from '../../components/RequestAttachmentPreview.jsx'

function changeValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function ReviewRequestPage({ onNavigate, requestId, role = 'approver', returnPage = 'home' }) {
  const [request, setRequest] = useState(null)
  const [history, setHistory] = useState([])
  const [activity, setActivity] = useState([])
  const [attachments, setAttachments] = useState([])
  const [attachmentPreview, setAttachmentPreview] = useState(null)
  const [stepId, setStepId] = useState('')
  const [delegation, setDelegation] = useState(null)
  const [requiresPasskey, setRequiresPasskey] = useState(false)
  const [stepLookupError, setStepLookupError] = useState('')
  const [decision, setDecision] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(requestId) && isApiConfigured())
  const [saving, setSaving] = useState(false)
  const errorRef = useRef(null)
  useEffect(() => {
    if (!error && !stepLookupError) return
    const alert = errorRef.current
    if (!alert) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    alert.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' })
    alert.focus({ preventScroll: true })
  }, [error, stepLookupError])
  useEffect(() => {
    if (!requestId || !isApiConfigured()) { setRequest(null); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    Promise.allSettled([workflowApi.request(requestId), workflowApi.approvalHistory(requestId), workflowApi.attachments(requestId), workflowApi.pendingApprovals(), workflowApi.timeline(requestId)]).then(([requestResult, historyResult, fileResult, pendingResult, timelineResult]) => {
      if (!active) return
      if (requestResult.status === 'fulfilled') setRequest(requestResult.value)
      else setError(requestResult.reason?.message || 'Could not load this request.')
      setHistory(historyResult.status === 'fulfilled' ? apiItems(historyResult.value?.steps || historyResult.value) : [])
      setAttachments(fileResult.status === 'fulfilled' ? apiItems(fileResult.value) : [])
      setActivity(timelineResult.status === 'fulfilled' ? apiItems(timelineResult.value?.events) : [])
      const pending = pendingResult.status === 'fulfilled' ? apiItems(pendingResult.value) : []
      // The decision endpoint needs the approval step ID, not the request ID.
      // Keep a few common API casing/shape variants safe, while preferring the documented stepId.
      const actionableStep = pending.find((step) => String(step.requestId ?? step.RequestId) === String(requestId))
      const actionableStepId = actionableStep?.stepId ?? actionableStep?.StepId ?? actionableStep?.id ?? ''
      setStepId(actionableStepId)
      setRequiresPasskey(Boolean(actionableStep?.requiresPasskey))
      setDelegation(actionableStep?.viaDelegation ? actionableStep : null)
      setStepLookupError(pendingResult.status === 'rejected'
        ? pendingResult.reason?.message || 'Could not check whether this request is waiting for your approval.'
        : actionableStep ? '' : 'This request is not currently assigned to your approval queue. Refresh the queue or check that your account has the required approver role.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])
  const close = () => onNavigate(role, returnPage)
  const previewAttachment = async (file) => {
    try {
      const blob = await workflowApi.downloadAttachment(requestId, file.id)
      setAttachmentPreview({ file, blob })
    } catch (downloadError) {
      setError(downloadError.message || 'This file could not be opened.')
    }
  }
  const dialogRef = useDialogAccessibility({ onEscape: close })
  const latestResubmission = request?.latestResubmission || null
  const resubmissionChanges = Array.isArray(latestResubmission?.changes) ? latestResubmission.changes : []
  const finish = async () => {
    if (!request || !decision) return
    if (!stepId) { setError(stepLookupError || 'No actionable approval step was found for this request.'); return }
    if (decision !== 'approve' && !reason.trim()) { setError('Add a reason so the requester knows what to change.'); return }
    setSaving(true); setError('')
    try {
      if (decision === 'approve') await passkeyApi.runProtectedAction('ApproveStep', stepId, (confirmation) => workflowApi.approve(stepId, reason.trim() ? { comment: reason.trim() } : {}, confirmation), requiresPasskey)
      if (decision === 'reject' || decision === 'reject-resubmit') {
        await workflowApi.reject(stepId, reason.trim(), decision === 'reject-resubmit')
      }
      onNavigate(role, 'approvals')
    } catch (requestError) { setError(requestError.message || 'The decision could not be saved.') }
    finally { setSaving(false) }
  }
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <aside ref={dialogRef} tabIndex={-1} className="employee-request-drawer approver-review-drawer" role="dialog" aria-modal="true" aria-label="Review request">
      <div className="employee-drawer-heading"><span style={{ fontSize: 12, color: 'var(--muted)' }}>{request ? requestReference(request) : ''}</span><button type="button" className="employee-drawer-close" aria-label="Close review" onClick={close}>×</button></div>
      {loading && <p role="status" className="finance-empty-state">Loading request…</p>}
      {!loading && !request && <div className="finance-empty-state">{error || (isApiConfigured() ? 'Choose a request from your approval queue to review it.' : 'Request details will appear when the backend is connected.')}</div>}
      {request && <>
        {(error || stepLookupError) && <p ref={errorRef} tabIndex={-1} role="alert" className="employee-form-error approver-review-error">{error || stepLookupError}</p>}
        <h2 style={{ margin: '12px 0 10px', font: '700 20px Sora,sans-serif' }}>{requestTitle(request)}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}><StatusPill>{requestStatus(request)}</StatusPill><span style={{ fontSize: 11, color: 'var(--muted)' }}>{dateTime(request.createdAt)}</span></div>
        <div className="approver-reason-callout"><b>Approval role</b><span>{request.currentApprovalRole || ''}</span></div>
        {delegation && <div className="approver-reason-callout" style={{ background: 'var(--mint-soft)' }}><b>Delegated approval</b><span>You’re acting for {delegation.onBehalfOfName || delegation.onBehalfOfEmail || 'another approver'}{delegation.delegationEndsAt ? ` until ${dateTime(delegation.delegationEndsAt)}` : ''}.</span></div>}
        <div className="approver-requester"><span aria-hidden="true">{String(request.requester || '').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><b>{request.requester?.fullName || request.requester || ''}</b><small>{request.requester?.email || request.requesterEmail || request.department || ''}</small></div></div>
        <div className="approver-details-grid"><div><span>Amount</span><b>{requestMoney(request)}</b></div><div><span>Category</span><b>{request.category || ''}</b></div></div>
        {(request.justification || request.description) && <div className="approver-justification"><span>Why they need it</span><p>{request.justification || request.description}</p></div>}
        {request.lastDecision?.reason && <div className="approver-justification"><b>{request.lastDecision.action === 'reject' ? 'Previous rejection reason' : 'Changes requested'}{request.lastDecision.stage ? ` · ${request.lastDecision.stage}` : ''}</b><p>{request.lastDecision.reason}</p><small>{request.lastDecision.by || 'Approver'}{request.lastDecision.byEmail ? ` · ${request.lastDecision.byEmail}` : ''}</small></div>}
        {latestResubmission && <section className="approver-resubmission-changes" aria-label="Changes in the latest resubmission">
          <div className="approver-resubmission-heading"><span>Updated request</span><small>{[latestResubmission.submittedBy?.fullName, latestResubmission.submittedBy?.email, latestResubmission.submittedAt ? dateTime(latestResubmission.submittedAt) : ''].filter(Boolean).join(' · ')}</small></div>
          {resubmissionChanges.length ? <ul>{resubmissionChanges.map((change, index) => <li key={`${change.field || change.label || 'change'}-${index}`}>
            <b>{change.label || change.field || `Change ${index + 1}`}</b>
            <span><del>{changeValue(change.before)}</del><i aria-hidden="true">→</i><strong>{changeValue(change.after)}</strong></span>
          </li>)}</ul> : <p>The requester resubmitted this request. A field-by-field change summary is not available.</p>}
        </section>}
        <section className="approver-route"><h3>Approval route</h3>{(Array.isArray(request.approvalRoute) ? request.approvalRoute : history).map((item, index) => {
          const decisions = item.decisions || []
          const latest = decisions[decisions.length - 1]
          const person = item.decidedBy || null
          const approvers = Array.isArray(item.approvers) ? item.approvers : []
          const people = approvers.map((approver) => `${approver.fullName || approver.email}${approver.email ? ` · ${approver.email}` : ''}${approver.standingInFor ? ` · covering ${approver.standingInFor}` : ''}${approver.away ? ' · away' : ''}`).join('; ')
          return <div key={item.id || `${item.role}-${index}`}><i>{index + 1}</i><span><b>{item.role || `Approval ${item.stepOrder || index + 1}`}</b><small>{item.status || 'Waiting'}{(latest?.actorName || person?.fullName) ? ` · ${latest?.actorName || person.fullName}` : ''}{(latest?.actorEmail || person?.email) ? ` · ${latest?.actorEmail || person.email}` : ''}</small>{latest?.reason && <small>Reason: {latest.reason}</small>}{people && <small>{people}</small>}{item.decidedAt && <small>{dateTime(item.decidedAt)}</small>}</span></div>
        })}{!(request.approvalRoute?.length || history.length) && <p className="finance-empty-state">No approval history has been recorded.</p>}</section>
        <section className="approver-route"><h3>Recent activity</h3>{activity.map((event, index) => <div key={`${event.at}-${index}`}><i>{index + 1}</i><span><b>{event.text || event.action}</b><small>{[event.by?.fullName, event.by?.email, event.stage, event.reason, dateTime(event.at)].filter(Boolean).join(' · ')}</small></span></div>)}{!activity.length && <p className="finance-empty-state">Activity history is not available.</p>}</section>
        <section className="approver-route"><h3>Attachments</h3>{attachments.map((file) => <div key={file.id}><span><b>{file.fileName || file.name || ''}</b><small>{file.contentType || ''}</small></span><button type="button" className="approver-file-download" onClick={() => previewAttachment(file)}>View</button></div>)}{!attachments.length && <p className="finance-empty-state">No attachments.</p>}</section>
        {stepId && <div className="approver-decision-area">{decision ? <><Field as="textarea" label={decision === 'approve' ? 'Note (optional)' : 'Reason'} placeholder="Write a clear note for the requester" value={reason} onChange={(event) => { setReason(event.target.value); setError('') }} style={{ minHeight: 74, padding: 11, resize: 'vertical' }} /><div style={{ display: 'flex', gap: 8, marginTop: 9 }}><Button variant="secondary" style={{ flex: 1 }} disabled={saving} onClick={() => { setDecision(''); setError('') }}>Cancel</Button><Button style={{ flex: 1 }} disabled={saving} onClick={finish}>{saving ? 'Saving…' : decision === 'approve' ? 'Confirm approval' : decision === 'reject-resubmit' ? 'Reject & Re-submit' : 'Confirm rejection'}</Button></div></> : <><Button onClick={() => setDecision('approve')} style={{ width: '100%' }}>✓ &nbsp; Approve</Button><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}><Button variant="secondary" onClick={() => { setDecision('reject'); setReason(''); setError('') }}>Reject</Button><Button variant="secondary" onClick={() => { setDecision('reject-resubmit'); setReason(''); setError('') }}>Reject &amp; Re-submit</Button></div></>}</div>}
      </>}
    </aside>
    {attachmentPreview && <RequestAttachmentPreview attachment={attachmentPreview.file} blob={attachmentPreview.blob} onClose={() => setAttachmentPreview(null)} />}
  </div>
}
export default ReviewRequestPage
