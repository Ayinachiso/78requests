import { useEffect, useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { requestReference, requestTitle, dateTime } from '../../services/requestPresentation.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import CommaAmountField from '../../components/CommaAmountField.jsx'
import RequestAttachmentPreview from '../../components/RequestAttachmentPreview.jsx'
import RequestReceiptsPanel from '../../components/RequestReceiptsPanel.jsx'

function ReceiptCheckPage({ onNavigate, payment, onFinanceMutation, currentUser, readOnly = false }) {
  const [detail, setDetail] = useState(null)
  const [request, setRequest] = useState(null)
  const [approvalSteps, setApprovalSteps] = useState([])
  const [amountSpent, setAmountSpent] = useState('')
  const [resolutionNote, setResolutionNote] = useState('')
  const [refunds, setRefunds] = useState([])
  const [refundAmount, setRefundAmount] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [rejectRefundId, setRejectRefundId] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [proofPreview, setProofPreview] = useState(null)
  const [loading, setLoading] = useState(Boolean(payment?.id))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const close = () => onNavigate('finance', 'home')
  const dialogRef = useDialogAccessibility({ open: Boolean(payment?.id), onEscape: () => { if (!saving) close() } })
  useEffect(() => {
    if (!payment?.id) { setLoading(false); return }
    let active = true
    setLoading(true); setError('')
    Promise.allSettled([workflowApi.financeDetails(payment.id), workflowApi.requestRefunds(payment.id), workflowApi.request(payment.id), workflowApi.approvalHistory(payment.id)]).then(([detailResult, refundResult, requestResult, approvalResult]) => {
      if (!active) return
      if (detailResult.status === 'rejected') setError(detailResult.reason?.message || 'Finance details could not be loaded.')
      else setDetail(detailResult.value)
      if (requestResult.status === 'fulfilled') setRequest(requestResult.value)
      if (approvalResult.status === 'fulfilled') setApprovalSteps(Array.isArray(approvalResult.value?.steps) ? approvalResult.value.steps : Array.isArray(approvalResult.value) ? approvalResult.value : approvalResult.value?.items || [])
      if (refundResult.status === 'fulfilled') {
        const value = refundResult.value
        setRefunds(Array.isArray(value) ? value : value?.items || value?.refunds || [])
      } else if (detailResult.status === 'fulfilled') setRefunds(detailResult.value?.refunds || [])
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [payment?.id])
  const amountDisbursed = (detail?.payments || []).filter((row) => ['Successful', 'Completed', 'Paid'].includes(row.status)).reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const reportedSpend = Number(amountSpent)
  const hasSpendMismatch = amountSpent !== '' && Number.isFinite(reportedSpend) && Math.abs(reportedSpend - amountDisbursed) > 0.001
  const hasUnusedFunds = amountSpent !== '' && Number.isFinite(reportedSpend) && reportedSpend < amountDisbursed - 0.001
  const userId = String(currentUser?.id || '').toLowerCase()
  const userEmail = String(currentUser?.email || '').toLowerCase()
  const isRequester = Boolean(userId && String(request?.requesterId || '').toLowerCase() === userId)
  const approvedByMe = approvalSteps.some((step) => (Array.isArray(step.decisions) ? step.decisions : []).some((decision) => {
    const action = String(decision.action || '').toLowerCase()
    const actorId = String(decision.actorId || decision.decidedById || decision.actor?.id || '').toLowerCase()
    const actorEmail = String(decision.actorEmail || decision.actor?.email || '').toLowerCase()
    return action.includes('approve') && ((userId && actorId === userId) || (userEmail && actorEmail === userEmail))
  }))
  const ownWork = isRequester || approvedByMe
  const hasPendingTopUp = (request?.topUps || []).some((item) => ['InReview', 'MoreInfoRequested', 'AwaitingPayment'].includes(item.status))
  const reconcile = async (event) => {
    event.preventDefault(); setError(''); setSuccess('')
    if (amountSpent === '' || !Number.isFinite(reportedSpend) || reportedSpend < 0) {
      setError('Enter a valid amount spent before saving the reconciliation.')
      return
    }
    if (hasSpendMismatch && !resolutionNote.trim()) {
      setError('Add a resolution note when the amount spent differs from the amount paid.')
      return
    }
    setSaving(true)
    try {
      const body = { amountSpent: Number(amountSpent), resolutionNote: resolutionNote.trim() || null }
      await passkeyApi.runProtectedAction('Reconcile', payment.id, (confirmation) => workflowApi.reconcile(payment.id, body, confirmation))
      await refreshRefunds(); setSuccess('Reconciliation saved by the API.')
    } catch (requestError) { setError(requestError.message || 'Reconciliation could not be saved.') }
    finally { setSaving(false) }
  }
  const refreshRefunds = async () => {
    const [nextDetail, result, nextRequest] = await Promise.all([workflowApi.financeDetails(payment.id), workflowApi.requestRefunds(payment.id), workflowApi.request(payment.id)])
    setDetail(nextDetail)
    setRequest(nextRequest)
    setRefunds(Array.isArray(result) ? result : result?.items || result?.refunds || [])
    onFinanceMutation?.()
  }
  const askForRefund = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('')
    try {
      await workflowApi.askForRefund(payment.id, { amount: Number(refundAmount), reason: refundReason.trim() })
      setRefundAmount(''); setRefundReason(''); await refreshRefunds(); setSuccess('The requester has been asked to return the unused funds.')
    } catch (requestError) { setError(requestError.message || 'The refund request could not be sent.') }
    finally { setSaving(false) }
  }
  const confirmRefund = async (refund) => {
    setSaving(true); setError(''); setSuccess('')
    try {
      await passkeyApi.runProtectedAction('ConfirmRefund', payment.id, (confirmation) => workflowApi.confirmRefundById(payment.id, refund.id, confirmation))
      await refreshRefunds()
      setSuccess('Refund confirmed and reconciliation completed.')
    } catch (requestError) {
      const message = requestError.message || 'Refund confirmation could not be saved.'
      setError(/refund reporter cannot confirm/i.test(message)
        ? 'A different Finance Officer must confirm this refund. The person who reported it cannot confirm it.'
        : message)
    }
    finally { setSaving(false) }
  }
  const rejectRefund = async (event) => {
    event.preventDefault()
    if (rejectReason.trim().length < 3) { setError('Add a reason so the requester knows what to correct.'); return }
    setSaving(true); setError(''); setSuccess('')
    try {
      await workflowApi.rejectRefund(payment.id, rejectRefundId, rejectReason.trim())
      setRejectRefundId(''); setRejectReason(''); await refreshRefunds(); setSuccess('Refund report returned to the requester.')
    } catch (requestError) { setError(requestError.message || 'The refund report could not be returned.') }
    finally { setSaving(false) }
  }
  const openRefundProof = async (refund) => {
    try {
      const blob = await workflowApi.refundProof(payment.id, refund.id)
      setProofPreview({ attachment: { fileName: refund.proofFileName || refund.proof || 'Refund proof', contentType: blob.type }, blob })
    } catch (requestError) { setError(requestError.message || 'Refund proof could not be opened.') }
  }
  const currency = detail?.currency || 'NGN'
  const onHold = Boolean(payment?.onHold)
  const money = (value) => value == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value)
  const hasPayments = detail?.payments?.length > 0
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <FeedbackToast message={success} type="success" onClose={() => setSuccess('')} />
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={loading ? 'Loading finance details…' : ''} type="loading" duration={0} />
    <aside ref={dialogRef} tabIndex={-1} className="employee-request-drawer finance-side-drawer" role="dialog" aria-modal="true" aria-label="Payment reconciliation details">
      <div className="finance-drawer-topline"><span>{detail?.referenceNo || requestReference(payment)}</span><button className="employee-drawer-close" type="button" aria-label="Close" onClick={close}>×</button></div>
      {!loading && !payment?.id && <p>Select a request from Payments to see its details.</p>}
      {detail && <>
        <h2 className="finance-drawer-title">{requestTitle(detail)}</h2><div className="finance-status-line"><StatusPill>{detail.status}</StatusPill><b>{money(detail.totalAmount)}</b></div>
        {onHold && <div className="finance-detail-callout is-on-hold"><b>Finance actions paused</b><span>Compliance has placed this request on hold. Reconciliation and refund confirmation are unavailable until the hold is lifted.</span></div>}
        {ownWork && !readOnly && <div className="finance-detail-callout is-on-hold"><b>Another Finance teammate must handle this</b><span>You submitted or approved this request, so the backend prevents you from reconciling it or confirming its refund.</span></div>}
        {hasPendingTopUp && <div className="finance-detail-callout"><b>Reconciliation is waiting on a top-up</b><span>At least one top-up is still being approved or paid. Reconcile the original after those payments are complete.</span></div>}
        <h3 className="finance-detail-heading">Payments recorded</h3>
        {hasPayments ? <div className="finance-list">{detail.payments.map((row) => <div className="finance-payment-row" key={row.id}><span className="finance-row-copy"><b>{money(row.amount)} · {row.status}</b><span>{row.reference || 'No reference'} · {dateTime(row.completedAt || row.initiatedAt)}</span>{row.note && <small>Part payment reason: {row.note}</small>}</span></div>)}</div> : <p>No payment records have been returned.</p>}
        <h3 className="finance-detail-heading">Receipts</h3>
        <RequestReceiptsPanel requestId={payment.id} currency={currency} refreshKey={detail?.status} />
        <h3 className="finance-detail-heading">Reconciliation</h3>
        {detail.reconciliation ? <div className="finance-details-grid">{[['Amount disbursed', money(detail.reconciliation.amountDisbursed)], ['Amount spent', money(detail.reconciliation.amountSpent)], ['Difference', money(detail.reconciliation.difference)], ['Status', detail.reconciliation.status], ['Reviewed', dateTime(detail.reconciliation.reviewedAt)], ['Resolution note', detail.reconciliation.resolutionNote]].filter(([, value]) => value).map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div> : <p>No reconciliation record has been returned yet.</p>}
        <section>
          <h3 className="finance-detail-heading">Refunds</h3>
          {refunds.length ? <div className="finance-list">{refunds.map((refund) => <div key={refund.id} className="finance-refund-review">
            <div className="finance-refund-review-heading"><b>{money(refund.amount)}</b><StatusPill>{refund.status}</StatusPill></div>
            {refund.reason && <p>{refund.reason}</p>}
            {(refund.reference || refund.proof) && <small>Transfer reference: {refund.reference || refund.proof}</small>}
            {refund.rejectionReason && <p className="finance-footnote">Returned: {refund.rejectionReason}</p>}
            {refund.proofFileName && <Button variant="secondary" onClick={() => openRefundProof(refund)}>View proof · {refund.proofFileName}</Button>}
            {!readOnly && !ownWork && !onHold && refund.status === 'Reported' && <div className="finance-refund-review-actions">
              <Button disabled={saving} onClick={() => confirmRefund(refund)}>{saving ? 'Working…' : 'Confirm returned funds'}</Button>
              <Button variant="secondary" disabled={saving || Boolean(rejectRefundId)} onClick={() => { setRejectRefundId(refund.id); setRejectReason('') }}>Return for correction</Button>
              {rejectRefundId === refund.id && <form className="finance-refund-reject-form" onSubmit={rejectRefund}><Field as="textarea" label="Why are you returning this report?" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} minLength={3} maxLength={1000} rows={3} required placeholder="Explain what needs to be corrected" style={{ padding: 12 }} /><div><Button type="submit" disabled={saving || rejectReason.trim().length < 3}>{saving ? 'Sending…' : 'Send back to requester'}</Button><Button type="button" variant="quiet" disabled={saving} onClick={() => setRejectRefundId('')}>Cancel</Button></div></form>}
            </div>}
          </div>)}</div> : <p>No refund reports have been submitted.</p>}
          {!readOnly && !ownWork && !onHold && amountDisbursed > 0 && ['AwaitingPayment', 'Completed', 'Reconciled', 'Closed'].includes(detail.status) && !refunds.some((refund) => ['Requested', 'Reported'].includes(refund.status)) && <form noValidate onSubmit={askForRefund} className="finance-refund-request-form">
            <h4>Ask the requester to return money</h4>
            <p>Send a refund request for unused funds. The requester will upload proof after transferring the money back.</p>
            <CommaAmountField label={`Amount to return (${currency})`} value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} min="0" step="0.01" placeholder={hasUnusedFunds ? String(Math.max(0, amountDisbursed - reportedSpend)) : '0'} />
            <Field as="textarea" label="Reason" value={refundReason} onChange={(event) => setRefundReason(event.target.value)} minLength={3} maxLength={1000} rows={3} required placeholder="Explain why this amount should be returned" style={{ padding: 12 }} />
            <Button type="submit" disabled={saving || !Number(refundAmount) || refundReason.trim().length < 3}>{saving ? 'Sending request…' : 'Request refund from requester'}</Button>
          </form>}
        </section>
        {!readOnly && !ownWork && ['AwaitingReconciliation', 'ReceiptSubmitted'].includes(detail.status) && <form noValidate onSubmit={reconcile} className="finance-sticky-actions"><CommaAmountField label={`Amount spent (${currency})`} min="0" step="0.01" value={amountSpent} onChange={(event) => setAmountSpent(event.target.value)}/><Field label={`Resolution note${hasSpendMismatch ? ' (required when amounts differ)' : ' (optional)'}`} value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)}/>{hasUnusedFunds && <p className="finance-footnote">Unused funds can be handled separately: reconcile the spend, then ask the requester to return the balance above.</p>}<Button type="submit" disabled={onHold || saving || hasPendingTopUp}>{saving ? 'Saving…' : 'Save reconciliation'}</Button></form>}
        <p className="finance-footnote">{readOnly ? 'Finance details are read-only for Super Admin.' : 'The API records reconciliation decisions. This interface does not perform a bank transfer.'}</p>
      </>}
      <div className="finance-sticky-actions"><Button variant="secondary" onClick={close}>Close</Button></div>
    </aside>
    {proofPreview && <RequestAttachmentPreview attachment={proofPreview.attachment} blob={proofPreview.blob} onClose={() => setProofPreview(null)} />}
  </div>
}
export default ReceiptCheckPage
