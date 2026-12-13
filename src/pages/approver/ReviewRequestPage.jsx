import { useEffect, useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { dateTime, requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'

function ReviewRequestPage({ onNavigate, requestId, role = 'approver', returnPage = 'home' }) {
  const [request, setRequest] = useState(null)
  const [history, setHistory] = useState([])
  const [attachments, setAttachments] = useState([])
  const [stepId, setStepId] = useState('')
  const [requiresPasskey, setRequiresPasskey] = useState(false)
  const [stepLookupError, setStepLookupError] = useState('')
  const [decision, setDecision] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(requestId) && isApiConfigured())
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!requestId || !isApiConfigured()) { setRequest(null); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    Promise.allSettled([workflowApi.request(requestId), workflowApi.approvalHistory(requestId), workflowApi.attachments(requestId), workflowApi.pendingApprovals()]).then(([requestResult, historyResult, fileResult, pendingResult]) => {
      if (!active) return
      if (requestResult.status === 'fulfilled') setRequest(requestResult.value)
      else setError(requestResult.reason?.message || 'Could not load this request.')
      setHistory(historyResult.status === 'fulfilled' ? apiItems(historyResult.value?.steps || historyResult.value) : [])
      setAttachments(fileResult.status === 'fulfilled' ? apiItems(fileResult.value) : [])
      const pending = pendingResult.status === 'fulfilled' ? apiItems(pendingResult.value) : []
      // The decision endpoint needs the approval step ID, not the request ID.
      // Keep a few common API casing/shape variants safe, while preferring the documented stepId.
      const actionableStep = pending.find((step) => String(step.requestId ?? step.RequestId) === String(requestId))
      const actionableStepId = actionableStep?.stepId ?? actionableStep?.StepId ?? actionableStep?.id ?? ''
      setStepId(actionableStepId)
      setRequiresPasskey(Boolean(actionableStep?.requiresPasskey))
      setStepLookupError(pendingResult.status === 'rejected'
        ? pendingResult.reason?.message || 'Could not check whether this request is waiting for your approval.'
        : actionableStep ? '' : 'This request is not currently assigned to your approval queue. Refresh the queue or check that your account has the required approver role and position.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])
  const close = () => onNavigate(role, returnPage)
  const dialogRef = useDialogAccessibility({ onEscape: close })
  const finish = async () => {
    if (!request || !decision) return
    if (!stepId) { setError(stepLookupError || 'No actionable approval step was found for this request.'); return }
    if (decision !== 'approve' && !reason.trim()) { setError('Add a reason so the requester knows what to change.'); return }
    setSaving(true); setError('')
    try {
      if (decision === 'approve') await passkeyApi.runProtectedAction('ApproveStep', stepId, (confirmation) => workflowApi.approve(stepId, reason.trim() ? { comment: reason.trim() } : {}, confirmation), requiresPasskey)
      if (decision === 'return') await workflowApi.returnForChanges(stepId, reason.trim())
      if (decision === 'reject') await workflowApi.reject(stepId, reason.trim())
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
        <h2 style={{ margin: '12px 0 10px', font: '700 20px Sora,sans-serif' }}>{requestTitle(request)}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}><StatusPill>{requestStatus(request)}</StatusPill><span style={{ fontSize: 11, color: 'var(--muted)' }}>{dateTime(request.createdAt)}</span></div>
        <div className="approver-reason-callout"><b>Approval position</b><span>{request.currentApprovalPosition || ''}</span></div>
        <div className="approver-requester"><span aria-hidden="true">{String(request.requester || '').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><b>{request.requester || ''}</b><small>{request.department || ''}</small></div></div>
        <div className="approver-details-grid"><div><span>Amount</span><b>{requestMoney(request)}</b></div><div><span>Category</span><b>{request.category || ''}</b></div></div>
        {(request.justification || request.description) && <div className="approver-justification"><span>Why they need it</span><p>{request.justification || request.description}</p></div>}
        <section className="approver-route"><h3>Approval history</h3>{history.map((item, index) => <div key={item.id || `${item.positionId}-${index}`}><i>{index + 1}</i><span><b>{item.position || item.actorName || item.action || ''}</b><small>{[item.action, item.comment, dateTime(item.createdAt)].filter(Boolean).join(' · ')}</small></span></div>)}{!history.length && <p className="finance-empty-state">No approval history has been recorded.</p>}</section>
        <section className="approver-route"><h3>Attachments</h3>{attachments.map((file) => <div key={file.id}><span><b>{file.fileName || file.name || ''}</b><small>{file.contentType || ''}</small></span></div>)}{!attachments.length && <p className="finance-empty-state">No attachments.</p>}</section>
        {(error || stepLookupError) && <p role="alert" className="employee-form-error">{error || stepLookupError}</p>}
        {stepId && <div className="approver-decision-area">{decision ? <><Field as="textarea" label={decision === 'approve' ? 'Note (optional)' : 'Reason'} placeholder="Write a clear note for the requester" value={reason} onChange={(event) => { setReason(event.target.value); setError('') }} style={{ minHeight: 74, padding: 11, resize: 'vertical' }} /><div style={{ display: 'flex', gap: 8, marginTop: 9 }}><Button variant="secondary" style={{ flex: 1 }} disabled={saving} onClick={() => { setDecision(''); setError('') }}>Cancel</Button><Button style={{ flex: 1 }} disabled={saving} onClick={finish}>{saving ? 'Saving…' : decision === 'approve' ? 'Confirm approval' : decision === 'return' ? 'Send back' : 'Confirm reject'}</Button></div></> : <><Button onClick={() => setDecision('approve')} style={{ width: '100%' }}>✓ &nbsp; Approve</Button><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}><Button variant="secondary" onClick={() => { setDecision('return'); setReason('') }}>Ask a question</Button><Button variant="secondary" onClick={() => { setDecision('reject'); setReason('') }}>Reject</Button></div></>}</div>}
      </>}
    </aside>
  </div>
}
export default ReviewRequestPage
