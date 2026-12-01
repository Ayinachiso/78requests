import { useEffect, useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { requestMoney, requestReference, requestTitle, dateTime } from '../../services/requestPresentation.js'

function ReceiptCheckPage({ onNavigate, payment }) {
  const [detail, setDetail] = useState(null)
  const [amountSpent, setAmountSpent] = useState('')
  const [resolutionNote, setResolutionNote] = useState('')
  const [refundEvidence, setRefundEvidence] = useState('')
  const [loading, setLoading] = useState(Boolean(payment?.id))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const close = () => onNavigate('finance', 'home')
  useEffect(() => {
    if (!payment?.id) { setLoading(false); return }
    let active = true
    setLoading(true); setError('')
    workflowApi.financeDetails(payment.id).then((result) => { if (active) setDetail(result) }).catch((requestError) => { if (active) setError(requestError.message || 'Finance details could not be loaded.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [payment?.id])
  const reconcile = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('')
    try {
      const result = await workflowApi.reconcile(payment.id, { amountSpent: Number(amountSpent), resolutionNote: resolutionNote.trim() || null, refundEvidence: refundEvidence.trim() || null })
      setDetail((value) => ({ ...value, reconciliation: result })); setSuccess('Reconciliation saved by the API.')
    } catch (requestError) { setError(requestError.message || 'Reconciliation could not be saved.') }
    finally { setSaving(false) }
  }
  const currency = detail?.currency || 'NGN'
  const money = (value) => value == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value)
  const hasPayments = detail?.payments?.length > 0
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <aside className="employee-request-drawer finance-side-drawer" role="dialog" aria-modal="true" aria-label="Payment reconciliation details">
      <div className="finance-drawer-topline"><span>{detail?.referenceNo || requestReference(payment)}</span><button className="employee-drawer-close" type="button" aria-label="Close" onClick={close}>×</button></div>
      {loading && <p>Loading finance details from the API…</p>}
      {error && <p role="alert" className="employee-form-error">{error}</p>}
      {!loading && !payment?.id && <p>Select a request from Payments to see its details.</p>}
      {detail && <>
        <h2 className="finance-drawer-title">{requestTitle(detail)}</h2><div className="finance-status-line"><StatusPill>{detail.status}</StatusPill><b>{money(detail.totalAmount)}</b></div>
        <h3 className="finance-detail-heading">Payments recorded</h3>
        {hasPayments ? <div className="finance-list">{detail.payments.map((row) => <div className="finance-payment-row" key={row.id}><span className="finance-row-copy"><b>{money(row.amount)} · {row.status}</b><span>{row.reference || 'No reference'} · {dateTime(row.completedAt || row.initiatedAt)}</span></span></div>)}</div> : <p>No payment records have been returned.</p>}
        <h3 className="finance-detail-heading">Reconciliation</h3>
        {detail.reconciliation ? <div className="finance-details-grid">{[['Amount disbursed', money(detail.reconciliation.amountDisbursed)], ['Amount spent', money(detail.reconciliation.amountSpent)], ['Difference', money(detail.reconciliation.difference)], ['Status', detail.reconciliation.status], ['Reviewed', dateTime(detail.reconciliation.reviewedAt)], ['Resolution note', detail.reconciliation.resolutionNote]].filter(([, value]) => value).map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div> : <p>No reconciliation record has been returned yet.</p>}
        {detail.status === 'AwaitingReconciliation' && <form onSubmit={reconcile} className="finance-sticky-actions"><Field label={`Amount spent (${currency})`} type="number" min="0" step="0.01" value={amountSpent} onChange={(event) => setAmountSpent(event.target.value)} required/><Field label="Resolution note (optional)" value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)}/><Field label="Refund evidence (required when funds remain)" value={refundEvidence} onChange={(event) => setRefundEvidence(event.target.value)}/><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save reconciliation'}</Button></form>}
        {success && <p role="status">{success}</p>}
        <p className="finance-footnote">The API records reconciliation decisions. This interface does not perform a bank transfer.</p>
      </>}
      <div className="finance-sticky-actions"><Button variant="secondary" onClick={close}>Close</Button></div>
    </aside>
  </div>
}
export default ReceiptCheckPage
