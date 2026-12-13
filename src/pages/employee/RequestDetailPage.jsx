import { useEffect, useState } from 'react'
import { PageTitle, Button, Surface, StatusPill, Notice } from '../../components/ProcurementUI.jsx'
import { tokens } from '../../styles/tokens.js'
import { workflowApi } from '../../services/workflowApi.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle, dateTime } from '../../services/requestPresentation.js'

function RequestDetailPage({ onNavigate, requestId, onSelectRequest, role = 'employee' }) {
  const [request, setRequest] = useState(null)
  const [history, setHistory] = useState([])
  const [attachments, setAttachments] = useState([])
  const [purchaseOrder, setPurchaseOrder] = useState(null)
  const [loading, setLoading] = useState(Boolean(requestId))
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState(null)

  useEffect(() => {
    if (!requestId) { setLoading(false); setRequest(null); return }
    let active = true
    setLoading(true); setError('')
    Promise.allSettled([workflowApi.request(requestId), workflowApi.approvalHistory(requestId), workflowApi.attachments(requestId)])
      .then(([requestResult, historyResult, attachmentResult]) => {
        if (!active) return
        if (requestResult.status === 'rejected') { setError(requestResult.reason?.message || 'Request details could not be loaded.'); return }
        setRequest(requestResult.value)
        if (['AwaitingPayment', 'AwaitingDelivery', 'Completed'].includes(requestResult.value.status)) {
          workflowApi.requestPurchaseOrder(requestId).then((order) => { if (active) setPurchaseOrder(order) }).catch(() => { if (active) setPurchaseOrder(null) })
        } else setPurchaseOrder(null)
        setHistory(apiItems(historyResult.status === 'fulfilled' ? historyResult.value?.steps || historyResult.value : []))
        setAttachments(apiItems(attachmentResult.status === 'fulfilled' ? attachmentResult.value : []))
      }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])

  const cancel = async () => {
    setBusy(true); setActionError('')
    try { await workflowApi.cancelRequest(requestId); const next = await workflowApi.request(requestId); setRequest(next) }
    catch (requestError) { setActionError(requestError.message || 'The request could not be cancelled.') }
    finally { setBusy(false) }
  }
  const addAttachment = async () => {
    if (!file) return
    setBusy(true); setActionError('')
    try { await workflowApi.uploadAttachment(requestId, file); setAttachments(apiItems(await workflowApi.attachments(requestId))); setFile(null) }
    catch (requestError) { setActionError(requestError.message || 'The document could not be uploaded.') }
    finally { setBusy(false) }
  }
  const confirmDelivery = async () => {
    if (!purchaseOrder?.id) return
    setBusy(true); setActionError('')
    try {
      const updated = await workflowApi.confirmDelivery(purchaseOrder.id)
      setPurchaseOrder(updated)
      setRequest((current) => ({ ...current, status: updated.requestStatus || current.status }))
    } catch (requestError) { setActionError(requestError.message || 'Delivery could not be confirmed.') }
    finally { setBusy(false) }
  }

  const back = <button type="button" onClick={() => onNavigate(role, role === 'finance' ? 'own-requests' : 'requests')} style={{ padding: 0, border: 0, background: 'transparent', color: tokens.muted, cursor: 'pointer' }}>My requests / {request ? requestReference(request) : 'Request'}</button>
  if (loading) return <><PageTitle eyebrow={back} title="Loading request" /><Surface>Loading request details from the API…</Surface></>
  if (error || !request) return <><PageTitle eyebrow={back} title="Request details" /><Surface><Notice tone={error ? 'warning' : 'info'}>{error || 'Choose a request from your list to view its details.'}</Notice><Button variant="secondary" onClick={() => onNavigate(role, role === 'finance' ? 'own-requests' : 'requests')}>Back to requests</Button></Surface></>

  const status = requestStatus(request)
  const canCancel = role !== 'superadmin' && ['Draft', 'InReview', 'Returned', 'AwaitingPurchaseOrder'].includes(request.status)
  const total = requestMoney(request)
  const currentPosition = request.currentApprovalPosition
  return <>
    <PageTitle eyebrow={back} title={requestTitle(request)} description={requestReference(request)} />
    <div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(280px,.8fr)', gap: 16, alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Surface><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}><div><div style={{ color: tokens.muted, fontSize: 12 }}>Request status</div><div style={{ marginTop: 8 }}><StatusPill>{status}</StatusPill></div></div>{total && <div style={{ textAlign: 'right' }}><div style={{ color: tokens.muted, fontSize: 12 }}>Total</div><b style={{ display: 'block', marginTop: 6, font: '700 22px Sora,sans-serif' }}>{total}</b></div>}</div><div style={{ height: 1, margin: '18px 0', background: tokens.line }} /><div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 18 }}>{[['Category', request.category?.name || request.category], ['Department', request.department?.name || request.department], ['Submitted', dateTime(request.createdAt)], ['Current approver position', currentPosition]].filter(([, value]) => value).map(([label, value]) => <div key={label}><span style={{ display: 'block', color: tokens.muted, fontSize: 11 }}>{label}</span><b style={{ display: 'block', marginTop: 5, font: '500 13px Inter,sans-serif' }}>{value}</b></div>)}</div>{request.items?.length > 0 && <div style={{ marginTop: 18 }}><h3>Items</h3>{request.items.map((item, index) => <p key={item.id || index}>{item.itemName} · {item.quantity} × {item.unitPrice}</p>)}</div>}</Surface>
        {(request.description || request.justification) && <Surface><h2 style={{ margin: '0 0 8px', font: '700 17px Sora,sans-serif' }}>Request details</h2>{request.description && <p style={{ margin: '0 0 8px', color: tokens.muted, font: '400 13px/1.65 Inter,sans-serif' }}>{request.description}</p>}{request.justification && <p style={{ margin: 0, color: tokens.muted, font: '400 13px/1.65 Inter,sans-serif' }}>{request.justification}</p>}</Surface>}
        {purchaseOrder && <Surface style={{ borderColor: tokens.line }}><h2 style={{ margin: '0 0 12px', font: '700 17px Sora,sans-serif' }}>Purchase order</h2><div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>{[['PO number', purchaseOrder.poNumber], ['Vendor', purchaseOrder.vendorName], ['Status', purchaseOrder.status], ['Expected delivery', dateTime(purchaseOrder.expectedDelivery)], ['Procurement officer', purchaseOrder.procurementOfficer]].filter(([, value]) => value).map(([label, value]) => <div key={label}><span style={{ display: 'block', color: tokens.muted, fontSize: 11 }}>{label}</span><b style={{ display: 'block', marginTop: 4, fontSize: 13 }}>{value}</b></div>)}</div>{purchaseOrder.notes && <p style={{ color: tokens.muted, fontSize: 12 }}>{purchaseOrder.notes}</p>}{role === 'employee' && ['Ordered', 'Shipped'].includes(purchaseOrder.status) && <Button disabled={busy} onClick={confirmDelivery} style={{ marginTop: 12 }}>{busy ? 'Saving…' : 'Confirm delivery'}</Button>}{actionError && <p role="alert" className="employee-form-error">{actionError}</p>}</Surface>}
        <Surface><h2 style={{ margin: '0 0 13px', font: '700 17px Sora,sans-serif' }}>Documents</h2>{attachments.length ? attachments.map((item) => <div key={item.id}>{item.fileName || item.name || 'Attachment'}</div>) : <p>No documents have been attached.</p>}{role !== 'superadmin' && <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12, flexWrap: 'wrap' }}><input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(event) => setFile(event.target.files?.[0] || null)} /><Button type="button" variant="secondary" disabled={!file || busy} onClick={addAttachment}>{busy ? 'Working…' : 'Upload document'}</Button></div>}</Surface>
      </div>
      <Surface><h2 style={{ margin: '0 0 18px', font: '700 17px Sora,sans-serif' }}>Approval progress</h2>{history.length ? <ol className="finance-trail">{history.map((step, index) => <li key={step.id || index}><b>{step.position || step.action || `Step ${index + 1}`}</b><small>{step.actorName || step.actor?.fullName || step.status || ''}{step.createdAt ? ` · ${dateTime(step.createdAt)}` : ''}{step.comment ? ` · ${step.comment}` : ''}</small></li>)}</ol> : <p>No approval history is available yet.</p>}{currentPosition && <Notice>Current approval position: {currentPosition}.</Notice>}{canCancel && <Button variant="secondary" disabled={busy} style={{ width: '100%', marginTop: 13 }} onClick={cancel}>{busy ? 'Working…' : 'Cancel request'}</Button>}{actionError && <p role="alert" className="employee-form-error">{actionError}</p>}</Surface>
      {role === 'employee' && request.status === 'AwaitingReconciliation' && <Surface style={{ gridColumn: '1 / -1', background: tokens.mintSoft, borderColor: tokens.mintSoft }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}><div><h2 style={{ margin: 0, font: '700 16px Sora,sans-serif' }}>Upload the purchase receipt</h2><p style={{ margin: '5px 0 0', color: tokens.muted, fontSize: 12 }}>Finance uses the receipt to reconcile the payment.</p></div><Button onClick={() => { onSelectRequest?.(request); onNavigate('employee', 'receipt') }}>Add a receipt</Button></div></Surface>}
    </div>
  </>
}
export default RequestDetailPage
