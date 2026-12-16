import { useEffect, useState } from 'react'
import { PageTitle, Button, Surface, StatusPill, Notice } from '../../components/ProcurementUI.jsx'
import { tokens } from '../../styles/tokens.js'
import { workflowApi } from '../../services/workflowApi.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle, dateTime } from '../../services/requestPresentation.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import MakeRequestPage from './MakeRequestPage.jsx'
import RequestAttachmentPreview from '../../components/RequestAttachmentPreview.jsx'
import RequestRefundsPanel from '../../components/RequestRefundsPanel.jsx'
import RequestReceiptsPanel from '../../components/RequestReceiptsPanel.jsx'
import RequestTopUpPanel from '../../components/RequestTopUpPanel.jsx'

function RequestDetailPage({ onNavigate, requestId, onSelectRequest, currentUser, role = 'employee' }) {
  const requestsPage = role === 'finance' ? 'own-requests' : role === 'employee' || role === 'superadmin' ? 'requests' : 'my-requests'
  const [request, setRequest] = useState(null)
  const [history, setHistory] = useState([])
  const [timeline, setTimeline] = useState([])
  const [waitingOn, setWaitingOn] = useState(null)
  const [attachments, setAttachments] = useState([])
  const [attachmentPreview, setAttachmentPreview] = useState(null)
  const [loading, setLoading] = useState(Boolean(requestId))
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [files, setFiles] = useState([])
  const [resubmitOpen, setResubmitOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!requestId) { setLoading(false); setRequest(null); setTimeline([]); setWaitingOn(null); return }
    let active = true
    setLoading(true); setError('')
    setTimeline([]); setWaitingOn(null); setHistory([]); setAttachments([])
    Promise.allSettled([workflowApi.request(requestId), workflowApi.approvalHistory(requestId), workflowApi.attachments(requestId), workflowApi.timeline(requestId)])
      .then(([requestResult, historyResult, attachmentResult, timelineResult]) => {
        if (!active) return
        if (requestResult.status === 'rejected') { setError(requestResult.reason?.message || 'Request details could not be loaded.'); return }
        setRequest(requestResult.value)
        setHistory(apiItems(historyResult.status === 'fulfilled' ? historyResult.value?.steps || historyResult.value : []))
        setAttachments(apiItems(attachmentResult.status === 'fulfilled' ? attachmentResult.value : []))
        if (timelineResult.status === 'fulfilled') {
          setTimeline(apiItems(timelineResult.value?.events))
          setWaitingOn(timelineResult.value?.waitingOn || null)
        }
      }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId, refreshKey])

  const cancel = async () => {
    setBusy(true); setActionError('')
    try { await workflowApi.cancelRequest(requestId); const next = await workflowApi.request(requestId); setRequest(next) }
    catch (requestError) { setActionError(requestError.message || 'The request could not be cancelled.') }
    finally { setBusy(false) }
  }
  const addAttachment = async () => {
    if (!files.length) return
    if (files.length > 10) { setActionError('Upload no more than 10 documents at once.'); return }
    const unsupported = files.find((file) => !/\.(pdf|docx?|jpe?g|png)$/i.test(file.name))
    if (unsupported) { setActionError(`${unsupported.name}: choose a PDF, Word document or image (JPG or PNG).`); return }
    const tooLarge = files.find((file) => file.size > 20 * 1024 * 1024)
    if (tooLarge) { setActionError(`${tooLarge.name} is larger than 20 MB. Choose a smaller file.`); return }
    setBusy(true); setActionError('')
    try {
      if (files.length === 1) await workflowApi.uploadAttachment(requestId, files[0])
      else await workflowApi.uploadAttachments(requestId, files)
      setAttachments(apiItems(await workflowApi.attachments(requestId))); setFiles([])
    }
    catch (requestError) { setActionError(requestError.message || 'The document could not be uploaded.') }
    finally { setBusy(false) }
  }
  const downloadAttachment = async (item) => {
    try {
      const blob = await workflowApi.downloadAttachment(requestId, item.id)
      setAttachmentPreview({ file: item, blob })
    } catch (requestError) { setActionError(requestError.message || 'This document could not be opened.') }
  }
  const back = <button type="button" onClick={() => onNavigate(role, requestsPage)} style={{ padding: 0, border: 0, background: 'transparent', color: tokens.muted, cursor: 'pointer' }}>My requests / {request ? requestReference(request) : 'Request'}</button>
  if (loading) return <><PageTitle eyebrow={back} title="Loading request" /><Surface>Loading request details from the API…</Surface></>
  if (error || !request) return <><PageTitle eyebrow={back} title="Request details" /><Surface><Notice tone={error ? 'warning' : 'info'}>{error || 'Choose a request from your list to view its details.'}</Notice><Button variant="secondary" onClick={() => onNavigate(role, requestsPage)}>Back to requests</Button></Surface></>

  const status = requestStatus(request)
  const isRequester = String(request.requesterId || '').toLowerCase() === String(currentUser?.id || '').toLowerCase()
  const canSubmitRequest = currentUser?.permissions?.includes('submit_request')
  const canUploadReceipt = currentUser?.permissions?.includes('upload_receipts')
  const canCancel = isRequester && canSubmitRequest && ['Draft', 'Submitted', 'InReview', 'MoreInfoRequested', 'Approved', 'AwaitingPayment'].includes(request.status)
  const total = requestMoney(request)
  const currentRole = request.currentApprovalRole
  const activeRouteStep = route.find((step) => ['pending', 'inprogress'].includes(String(step.status || '').toLowerCase())
    || (String(step.status || '').toLowerCase() === 'waiting' && step.role === currentRole))
  const currentApprover = request.currentApprover || request.assignedApprover || activeRouteStep?.approver || activeRouteStep?.assignedTo || activeRouteStep?.assignee || activeRouteStep?.approvers?.[0] || waitingOn?.people?.[0]
  const currentApproverName = request.currentApproverName || currentApprover?.fullName || currentApprover?.name || waitingOn?.people?.[0]?.fullName
  const currentApproverEmail = request.currentApproverEmail || currentApprover?.email || waitingOn?.people?.[0]?.email
  const latestRejection = [...history].reverse().flatMap((step) => [...(step.decisions || [])].reverse().map((decision) => ({ ...decision, stage: step.role || step.stage })))
    .find((decision) => /reject/i.test(String(decision.action || '')) && (decision.reason || decision.comment))
  const rejectionReason = request.lastDecision?.reason || latestRejection?.reason || latestRejection?.comment
  const canResubmitReturned = isRequester && canSubmitRequest && request.status === 'MoreInfoRequested'
  const canResubmitRejected = isRequester && canSubmitRequest && request.status === 'Rejected' && Boolean(request.canResubmit)
  const route = Array.isArray(request.approvalRoute) && request.approvalRoute.length ? request.approvalRoute : history
  return <>
    <PageTitle eyebrow={back} title={requestTitle(request)} description={requestReference(request)} />
    <FeedbackToast message={actionError} type="error" onClose={() => setActionError('')} />
    <div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(280px,.8fr)', gap: 16, alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: 14 }}>
        {request.aboveCategoryThreshold && <Notice>This request is above the category’s configured amount bands. It follows the highest approval route set for that category.</Notice>}
        <Surface><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}><div><div style={{ color: tokens.muted, fontSize: 12 }}>Request status</div><div style={{ marginTop: 8 }}><StatusPill>{status}</StatusPill></div></div>{total && <div style={{ textAlign: 'right' }}><div style={{ color: tokens.muted, fontSize: 12 }}>Total</div><b style={{ display: 'block', marginTop: 6, font: '700 22px Sora,sans-serif' }}>{total}</b></div>}</div><div style={{ height: 1, margin: '18px 0', background: tokens.line }} /><div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 18 }}>{[['Category', request.category?.name || request.category], ['Department', request.department?.name || request.department], ['Submitted', dateTime(request.createdAt)], ['Current approver role', currentRole], ['Current approver', currentApproverName], ['Approver email', currentApproverEmail], ['Requester', request.requester?.fullName || request.requester], ['Requester email', request.requester?.email || request.requesterEmail]].filter(([, value]) => value).map(([label, value]) => <div key={label}><span style={{ display: 'block', color: tokens.muted, fontSize: 11 }}>{label}</span><b style={{ display: 'block', marginTop: 5, font: '500 13px Inter,sans-serif' }}>{value}</b></div>)}</div>{request.items?.length > 0 && <div style={{ marginTop: 18 }}><h3>Items</h3>{request.items.map((item, index) => <p key={item.id || index}>{item.itemName} · {item.quantity} × {item.unitPrice}</p>)}</div>}</Surface>
        {(request.description || request.justification) && <Surface><h2 style={{ margin: '0 0 8px', font: '700 17px Sora,sans-serif' }}>Request details</h2>{request.description && <p style={{ margin: '0 0 8px', color: tokens.muted, font: '400 13px/1.65 Inter,sans-serif' }}>{request.description}</p>}{request.justification && <p style={{ margin: 0, color: tokens.muted, font: '400 13px/1.65 Inter,sans-serif' }}>{request.justification}</p>}</Surface>}
        <Surface><h2 style={{ margin: '0 0 13px', font: '700 17px Sora,sans-serif' }}>Documents</h2>{attachments.length ? attachments.map((item) => <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderTop: `1px solid ${tokens.line}` }}><span>{item.fileName || item.name || 'Attachment'}{item.contentType && <small style={{ display: 'block', color: tokens.muted, marginTop: 3 }}>{item.contentType}</small>}</span><Button type="button" variant="secondary" onClick={() => downloadAttachment(item)}>View</Button></div>) : <p>No documents have been attached.</p>}{isRequester && canSubmitRequest && ['Draft', 'Submitted', 'InReview', 'MoreInfoRequested', 'Approved', 'AwaitingPayment'].includes(request.status) && <div style={{ display: 'grid', gap: 8, marginTop: 12 }}><div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png" onChange={(event) => setFiles(Array.from(event.target.files || []))} /><Button type="button" variant="secondary" disabled={!files.length || busy} onClick={addAttachment}>{busy ? 'Working…' : `Upload ${files.length > 1 ? `${files.length} documents` : 'document'}`}</Button></div>{files.length > 0 && <small style={{ color: tokens.muted }}>{files.map((item) => item.name).join(' · ')}</small>}<small style={{ color: tokens.muted }}>Attach up to 10 PDFs, Word documents, or images (JPG or PNG), up to 20 MB each.</small></div>}</Surface>
        <RequestRefundsPanel request={request} currentUser={currentUser} onMutation={() => setRefreshKey((current) => current + 1)} />
        <RequestReceiptsPanel requestId={requestId} currency={request.currency} refreshKey={refreshKey} />
        <RequestTopUpPanel request={request} currentUser={currentUser} role={role} onSelectRequest={onSelectRequest} onNavigate={onNavigate} onClose={() => {}} onMutation={() => setRefreshKey((current) => current + 1)} />
      </div>
      <Surface><h2 style={{ margin: '0 0 18px', font: '700 17px Sora,sans-serif' }}>Approval progress</h2>{route.length ? <ol className="finance-trail">{route.map((step, index) => <li key={step.id || step.stepOrder || index}><b>{step.role || `Approval ${step.stepOrder || index + 1}`}</b><small>{step.decidedBy?.fullName ? `${step.decidedBy.fullName}${step.decidedBy.email ? ` · ${step.decidedBy.email}` : ''}` : ''}{(step.decisions || []).map((decision) => [decision.actorName || decision.actor?.fullName, decision.actorEmail || decision.actor?.email, decision.action, decision.reason || decision.comment, dateTime(decision.createdAt)].filter(Boolean).join(' · ')).filter(Boolean).join(' — ') || step.status || ''}</small>{step.approvers?.length > 0 && <small>{step.approvers.map((person) => `${person.fullName}${person.email ? ` · ${person.email}` : ''}${person.standingInFor ? ` · covering ${person.standingInFor}` : ''}${person.away ? ' · away' : ''}`).join('; ')}</small>}</li>)}</ol> : <p>No approval history is available yet.</p>}{waitingOn && <Notice>Waiting on {waitingOn.stage}{waitingOn.people?.length ? `: ${waitingOn.people.map((person) => `${person.fullName}${person.email ? ` · ${person.email}` : ''}`).join('; ')}` : ''}{waitingOn.since ? ` · Since ${dateTime(waitingOn.since)}` : ''}</Notice>}{timeline.length > 0 && <div style={{ marginTop: 16 }}><h3>Activity</h3>{timeline.map((event, index) => <p key={`${event.at}-${index}`} style={{ fontSize: 12, lineHeight: 1.5 }}>{dateTime(event.at)} · {event.text}{event.by?.email ? ` · ${event.by.email}` : ''}{event.reason ? ` · Reason: ${event.reason}` : ''}</p>)}</div>}{rejectionReason && <Notice tone="warning">{request.lastDecision?.action === 'reject' || latestRejection?.action === 'reject' ? `Rejected by ${request.lastDecision?.by || latestRejection?.actorName || 'approver'}` : 'Changes requested'}{request.lastDecision?.byEmail || latestRejection?.actorEmail ? ` · ${request.lastDecision?.byEmail || latestRejection?.actorEmail}` : ''}{request.lastDecision?.stage || latestRejection?.stage ? ` · ${request.lastDecision?.stage || latestRejection?.stage}` : ''}: {rejectionReason}</Notice>}{canResubmitReturned && <><Notice tone="info">This request was returned for changes. Update its title or written details and resubmit this same request. Its category, amount, items and approval route stay unchanged.</Notice><Button disabled={busy} style={{ width: '100%', marginTop: 13 }} onClick={() => setResubmitOpen(true)}>Edit and resubmit request</Button></>}{canResubmitRejected && <><Notice tone="info">An approver allowed this rejected request to be edited and sent through approval again.</Notice><Button disabled={busy} style={{ width: '100%', marginTop: 13 }} onClick={() => setResubmitOpen(true)}>Edit and resubmit request</Button></>}{request.status === 'Rejected' && isRequester && !canResubmitRejected && <Notice tone="warning">This request was rejected without resubmission. Ask the approver if it should be reopened.</Notice>}{canCancel && <Button variant="secondary" disabled={busy} style={{ width: '100%', marginTop: 13 }} onClick={cancel}>{busy ? 'Working…' : 'Cancel request'}</Button>}</Surface>
      {isRequester && canUploadReceipt && request.status === 'AwaitingReconciliation' && <Surface style={{ gridColumn: '1 / -1', background: tokens.mintSoft, borderColor: tokens.mintSoft }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}><div><h2 style={{ margin: 0, font: '700 16px Sora,sans-serif' }}>Upload the payment receipt</h2><p style={{ margin: '5px 0 0', color: tokens.muted, fontSize: 12 }}>Finance uses the receipt to reconcile the payment.</p></div><Button onClick={() => { onSelectRequest?.(request); onNavigate(role, 'receipt') }}>Add a receipt</Button></div></Surface>}
    </div>
    {resubmitOpen && <MakeRequestPage role={role} resubmitRequest={request} onClose={() => setResubmitOpen(false)} onResubmitted={() => setRefreshKey((current) => current + 1)} />}
    {attachmentPreview && <RequestAttachmentPreview attachment={attachmentPreview.file} blob={attachmentPreview.blob} onClose={() => setAttachmentPreview(null)} />}
  </>
}
export default RequestDetailPage
