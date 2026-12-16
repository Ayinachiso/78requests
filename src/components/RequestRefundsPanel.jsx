import { useCallback, useEffect, useState } from 'react'
import { Button, Field, Notice, StatusPill, Surface } from './ProcurementUI.jsx'
import CommaAmountField from './CommaAmountField.jsx'
import RequestAttachmentPreview from './RequestAttachmentPreview.jsx'
import { workflowApi } from '../services/workflowApi.js'
import '../styles/request-refunds.css'

const REFUNDABLE_STATUSES = new Set(['awaitingreconciliation', 'receiptsubmitted', 'refunddue', 'reconciled', 'closed', 'completed'])
const ACTIVE_REFUND_STATUSES = new Set(['reported'])
const statusKey = (value) => String(value || '').replace(/[^a-z]/gi, '').toLowerCase()

function formatMoney(amount, currency) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'NGN', maximumFractionDigits: 2 }).format(Number(amount) || 0)
}

export default function RequestRefundsPanel({ request, currentUser, onMutation }) {
  const requestId = request?.id
  const requesterId = request?.requesterId || request?.requester?.id
  const isRequester = Boolean(requesterId && currentUser?.id && String(requesterId).toLowerCase() === String(currentUser.id).toLowerCase())
  const canSubmit = isRequester && REFUNDABLE_STATUSES.has(statusKey(request?.status))
  const [refunds, setRefunds] = useState([])
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!requestId || !isRequester) return
    setLoading(true)
    setError('')
    try {
      const result = await workflowApi.requestRefunds(requestId)
      setRefunds(Array.isArray(result) ? result : result?.items || result?.refunds || [])
    } catch (loadError) {
      setError(loadError?.message || 'Refund details could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [requestId, isRequester])

  useEffect(() => { load() }, [load])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!file) { setError('Choose proof of the returned payment.'); return }
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { setError('Choose a PDF, JPG or PNG file.'); return }
    if (file.size > 20 * 1024 * 1024) { setError('The proof file must be 20 MB or smaller.'); return }
    const requestedRefund = refunds.find((refund) => statusKey(refund.status) === 'requested')
    const amountToReport = requestedRefund ? Number(requestedRefund.amount) : Number(amount)
    if (!amountToReport || amountToReport <= 0) { setError('Enter the amount you returned.'); return }
    setSaving(true)
    try {
      await workflowApi.sendRefund(requestId, { file, amount: amountToReport, reason: reason.trim() || undefined, reference: reference.trim() || undefined })
      setAmount(''); setReason(''); setReference(''); setFile(null)
      await load()
      onMutation?.()
    } catch (submitError) {
      setError(submitError?.message || 'Your refund report could not be submitted.')
    } finally {
      setSaving(false)
    }
  }

  const openProof = async (refund) => {
    try {
      const blob = await workflowApi.refundProof(requestId, refund.id)
      setPreview({ attachment: { fileName: refund.proofFileName || refund.proof || 'Refund proof', contentType: blob.type }, blob })
    } catch (previewError) {
      setError(previewError?.message || 'The refund proof could not be opened.')
    }
  }

  if (!isRequester || (!canSubmit && !refunds.length && !loading)) return null
  const activeRefund = refunds.some((refund) => ACTIVE_REFUND_STATUSES.has(statusKey(refund.status)))
  const requestedRefund = refunds.find((refund) => statusKey(refund.status) === 'requested')
  const amountToReport = requestedRefund ? String(requestedRefund.amount) : amount
  const currency = request?.currency || request?.currencyCode || 'NGN'

  return <>
    <Surface className="request-refunds-panel">
      <div className="request-refunds-heading"><div><span className="request-refunds-kicker">Payment follow-up</span><h2>Money returned</h2><p>Report any unused money you have sent back. Finance will review the proof.</p></div><StatusPill>{refunds.length} {refunds.length === 1 ? 'report' : 'reports'}</StatusPill></div>
      {error && <Notice tone="error">{error}</Notice>}
      {loading ? <p className="request-refunds-muted" role="status">Loading refund reports…</p> : refunds.length ? <div className="request-refunds-list">{refunds.map((refund) => <article className="request-refund-item" key={refund.id}>
        <div className="request-refund-item-top"><b>{formatMoney(refund.amount, currency)}</b><StatusPill>{refund.status}</StatusPill></div>
        {refund.reason && <p>{refund.reason}</p>}
        {refund.reference && <small>Transfer reference: {refund.reference}</small>}
        {refund.rejectionReason && <Notice tone="warning">Finance asked you to review this report: {refund.rejectionReason}</Notice>}
        {(refund.proofFileName || refund.proof) && <Button variant="secondary" onClick={() => openProof(refund)}>View proof · {refund.proofFileName || refund.proof}</Button>}
      </article>)}</div> : <p className="request-refunds-muted">No returned funds have been reported for this request.</p>}
      {canSubmit && <form className="request-refund-form" onSubmit={submit}>
        <h3>{activeRefund ? 'Refund report in progress' : requestedRefund ? 'Send proof for requested refund' : 'Report money returned'}</h3>
        {activeRefund ? <Notice>Your proof is with Finance for review. They’ll notify you when it is confirmed or returned for correction.</Notice> : <>
          {requestedRefund && <Notice>Finance asked you to return {formatMoney(requestedRefund.amount, currency)}. Send that exact amount with your proof.</Notice>}
          <CommaAmountField label={`Amount returned (${currency})`} value={amountToReport} onChange={(event) => setAmount(event.target.value)} disabled={Boolean(requestedRefund)} inputMode="decimal" placeholder="0" />
          <Field label="Transfer reference (optional)" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={200} placeholder="Bank transfer reference" />
          <Field as="textarea" label="Note for Finance (optional)" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} rows={3} placeholder="Add context about this returned payment" style={{ padding: 12 }} />
          <label className="request-refund-file"><span>Proof of return</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => setFile(event.target.files?.[0] || null)} /><small>PDF, JPG or PNG · up to 20 MB</small>{file && <b>{file.name}</b>}</label>
          <Button type="submit" disabled={saving || !file || !amountToReport}>{saving ? 'Sending report…' : requestedRefund ? 'Send proof to Finance' : 'Report money returned'}</Button>
        </>}
      </form>}
    </Surface>
    {preview && <RequestAttachmentPreview attachment={preview.attachment} blob={preview.blob} onClose={() => setPreview(null)} />}
  </>
}
