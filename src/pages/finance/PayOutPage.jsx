import { useEffect, useMemo, useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { requestReference, requestTitle, dateTime } from '../../services/requestPresentation.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { categoryName, departmentName, financeStatusLabel, requesterName } from './financeDashboardUtils.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'

function valueName(value) {
  if (typeof value === 'string') return value
  return value?.fullName || value?.name || value?.email || ''
}

function accountNumber(value) {
  if (typeof value === 'string') return value
  return value?.accountNumber || value?.accountNo || value?.number || ''
}

function decisionLabel(action) {
  const normalized = String(action || '').toLowerCase()
  if (normalized.includes('approve')) return 'Approved'
  if (normalized.includes('reject')) return 'Rejected'
  if (normalized.includes('return') || normalized.includes('info')) return 'Returned for changes'
  return String(action || 'Updated').replace(/([a-z])([A-Z])/g, '$1 $2')
}

function PayOutPage({ onNavigate, payment, onSelectPayment }) {
  const requestId = payment?.id
  const [detail, setDetail] = useState(null)
  const [request, setRequest] = useState(null)
  const [approvalSteps, setApprovalSteps] = useState([])
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [loading, setLoading] = useState(Boolean(requestId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const close = () => onNavigate('finance', 'home')
  const dialogRef = useDialogAccessibility({ open: Boolean(requestId), onEscape: () => { if (!saving) close() } })

  useEffect(() => {
    if (!requestId) { setDetail(null); setLoading(false); return }
    let active = true
    setLoading(true); setError(''); setDetail(null); setRequest(null); setApprovalSteps([])
    Promise.allSettled([workflowApi.financeDetails(requestId), workflowApi.request(requestId), workflowApi.approvalHistory(requestId)]).then(([financeResult, requestResult, approvalResult]) => {
      if (!active) return
      if (financeResult.status === 'rejected') throw financeResult.reason
      const result = financeResult.value
      setDetail(result)
      if (requestResult.status === 'fulfilled') setRequest(requestResult.value)
      if (approvalResult.status === 'fulfilled') setApprovalSteps(Array.isArray(approvalResult.value?.steps) ? approvalResult.value.steps : Array.isArray(approvalResult.value) ? approvalResult.value : approvalResult.value?.items || [])
      const paid = (result.payments || []).filter((item) => ['Successful', 'Completed', 'Paid'].includes(item.status)).reduce((sum, item) => sum + Number(item.amount || 0), 0)
      setAmount(String(Math.max(0, Number(result.totalAmount || 0) - paid)))
    }).catch((requestError) => { if (active) setError(requestError.message || 'Payment details could not be loaded.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])

  const paid = useMemo(() => (detail?.payments || []).filter((item) => item.status === 'Successful').reduce((sum, item) => sum + Number(item.amount || 0), 0), [detail])
  const remaining = Math.max(0, Number(detail?.totalAmount || 0) - paid)
  const submit = async () => {
    if (!requestId || !detail) return
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0 || value > remaining) { setError('Enter an amount greater than zero and no more than the remaining approved amount.'); return }
    setSaving(true); setError('')
    try {
      const body = { idempotencyKey: crypto.randomUUID(), amount: value, currency: detail.currency, reference: reference.trim() || null }
      const result = await passkeyApi.runProtectedAction('RecordPayment', requestId, (confirmation) => workflowApi.recordPayment(requestId, body, confirmation))
      onSelectPayment?.({ ...detail, recordedPayment: result })
      onNavigate('finance', 'after-payment')
    } catch (requestError) { setError(requestError.message || 'The payment record could not be saved.') }
    finally { setSaving(false) }
  }

  const info = { ...(payment || {}), ...(request || {}), ...(detail || {}) }
  const currency = detail?.currency || info.currency || 'NGN'
  const money = (value) => value == null ? '—' : new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value)
  const payee = info.paidTo || info.paymentDestination || info.payment?.paidTo || detail?.paidTo || detail?.paymentDestination
  const payeeName = valueName(payee) || requesterName(info)
  const payeeAccount = accountNumber(payee) || accountNumber(info.bankAccount) || info.accountNumber || info.requester?.accountNumber || ''
  const requestStatus = financeStatusLabel(info)
  const approvals = approvalSteps.flatMap((step) => (Array.isArray(step.decisions) ? step.decisions : []).map((decision) => ({
    key: decision.id || `${step.id}-${decision.createdAt || decision.action}`,
    title: valueName(decision.actor) || decision.actorName || step.position || 'Approver',
    subtitle: [step.position, decisionLabel(decision.action)].filter(Boolean).join(' · '),
    date: decision.createdAt,
    complete: ['approve', 'reject', 'return', 'info'].some((word) => String(decision.action || '').toLowerCase().includes(word)),
  })))
  const requester = requesterName(info)
  const created = info.createdAt
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <aside ref={dialogRef} tabIndex={-1} className="employee-request-drawer finance-side-drawer" role="dialog" aria-modal="true" aria-label={confirm ? 'Confirm payment record' : 'Payment details'}>
      <div className="finance-drawer-topline"><span>{detail?.referenceNo || requestReference(payment)}</span><button className="employee-drawer-close" type="button" aria-label="Close" onClick={close}>×</button></div>
      {loading && <p>Loading payment details from the API…</p>}
      {error && <p role="alert" className="employee-form-error">{error}</p>}
      {!loading && !requestId && <p>Select a request from the Payments page to review it.</p>}
      {detail && <>
        <span className="finance-request-type-pill">Procurement</span>
        <h2 className="finance-drawer-title">{requestTitle(info)}</h2>
        <div className="finance-status-line"><StatusPill>{requestStatus}</StatusPill><span>{money(detail.totalAmount)}</span></div>
        {requestStatus === 'Ready to pay' && <div className="finance-detail-callout"><b>Ready to pay</b><span>After you send the funds through Bank78, record the payment here with its reference. This screen saves a payment record and does not initiate the transfer.</span></div>}
        {detail.purchaseOrder && <div className="finance-detail-callout"><b>Purchase order</b><span>{detail.purchaseOrder.vendorName} · {detail.purchaseOrder.poNumber}</span></div>}
        <div className="finance-details-grid finance-payment-facts">
          <div><span>Amount</span><b>{money(detail.totalAmount)}</b></div>
          {categoryName(info) && <div><span>Category</span><b>{categoryName(info)}</b></div>}
          {departmentName(info) && <div><span>Department</span><b>{departmentName(info)}</b></div>}
          {(payee || payeeAccount) && <div className="finance-detail-wide"><span>Pay to</span><b>{[payeeName, payeeAccount && `Account ${payeeAccount}`].filter(Boolean).join(' · ')}</b></div>}
        </div>
        {payee && <div className="finance-payee-lock"><b>{payeeName || 'Payment recipient'}</b>{payeeAccount && <span>Bank78 account {payeeAccount}</span>}<small>The payment destination is shown as returned by the finance service.</small></div>}
        {(info.justification || info.description) && <section className="finance-payment-reason"><h3>Why you asked</h3><p>{info.justification || info.description}</p></section>}
        <h3 className="finance-detail-heading">Approval trail</h3>
        <ol className="finance-trail finance-approval-trail">
          {requester && <li className="is-complete"><b>{requester}</b><small>Submitted the request{created ? ` · ${dateTime(created)}` : ''}</small></li>}
          {approvals.map((step) => <li key={step.key} className={step.complete ? 'is-complete' : ''}><b>{step.title}</b><small>{step.subtitle}{step.date ? ` · ${dateTime(step.date)}` : ''}</small></li>)}
          <li className="is-current"><b>You</b><small>Finance Officer · {requestStatus}</small></li>
          <li><b>Completed</b><small>Request closed</small></li>
        </ol>
        <h3 className="finance-detail-heading">Finance records</h3>
        {detail.payments?.length ? <ol className="finance-trail finance-payment-history">{detail.payments.map((item) => <li key={item.id} className={['Successful', 'Completed', 'Paid'].includes(item.status) ? 'is-complete' : ''}><b>{money(item.amount)} · {item.status}</b><small>{item.reference || 'No reference'}{item.completedAt || item.initiatedAt ? ` · ${dateTime(item.completedAt || item.initiatedAt)}` : ''}</small></li>)}</ol> : <p className="finance-payment-empty">No payment records are saved for this request yet.</p>}
        {!confirm ? <>
          <div className="finance-details-grid finance-payment-totals"><div><span>Approved total</span><b>{money(detail.totalAmount)}</b></div><div><span>Already recorded</span><b>{money(paid)}</b></div><div className="finance-detail-wide"><span>Remaining to record</span><b>{money(remaining)}</b></div></div>
          <div className="finance-sticky-actions"><Button disabled={remaining <= 0} onClick={() => { setError(''); setConfirm(true) }}>Record payment</Button><Button variant="secondary" onClick={close}>Can’t pay yet</Button></div>
        </> : <>
          <h3 className="finance-detail-heading">Confirm payment record</h3>
          <Field label={`Amount (${currency})`} type="number" min="0.01" step="0.01" max={remaining} value={amount} onChange={(event) => setAmount(event.target.value)} />
          <Field label="Bank reference (optional)" value={reference} onChange={(event) => setReference(event.target.value)} />
          <p className="finance-footnote">The server checks your account permissions and prevents duplicate submissions. Recording here does not send money.</p>
          <div className="finance-sticky-actions"><Button disabled={saving || !amount} onClick={submit}>{saving ? 'Saving…' : `Record ${money(Number(amount))}`}</Button><Button variant="secondary" disabled={saving} onClick={() => setConfirm(false)}>Back</Button></div>
        </>}
      </>}
    </aside>
  </div>
}
export default PayOutPage
