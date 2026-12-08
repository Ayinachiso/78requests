import { useEffect, useMemo, useState } from 'react'
import { Button, Field, StatusPill, Notice } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { requestReference, requestTitle, dateTime } from '../../services/requestPresentation.js'
import { passkeyApi } from '../../services/passkeyApi.js'

function PayOutPage({ onNavigate, payment, onSelectPayment }) {
  const requestId = payment?.id
  const [detail, setDetail] = useState(null)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [loading, setLoading] = useState(Boolean(requestId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const close = () => onNavigate('finance', 'home')

  useEffect(() => {
    if (!requestId) { setDetail(null); setLoading(false); return }
    let active = true
    setLoading(true); setError('')
    workflowApi.financeDetails(requestId).then((result) => {
      if (!active) return
      setDetail(result)
      const paid = (result.payments || []).filter((item) => item.status === 'Successful').reduce((sum, item) => sum + Number(item.amount || 0), 0)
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

  const currency = detail?.currency || 'NGN'
  const money = (value) => value == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value)
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <aside className="employee-request-drawer finance-side-drawer" role="dialog" aria-modal="true" aria-label={confirm ? 'Confirm payment record' : 'Payment details'}>
      <div className="finance-drawer-topline"><span>{detail?.referenceNo || requestReference(payment)}</span><button className="employee-drawer-close" type="button" aria-label="Close" onClick={close}>×</button></div>
      {loading && <p>Loading payment details from the API…</p>}
      {error && <p role="alert" className="employee-form-error">{error}</p>}
      {!loading && !requestId && <Notice>Select a request from the Payments page to review it.</Notice>}
      {detail && <>
        <h2 className="finance-drawer-title">{requestTitle(detail)}</h2>
        <div className="finance-status-line"><StatusPill>{detail.status}</StatusPill><b>{money(detail.totalAmount)}</b></div>
        {detail.purchaseOrder && <Notice>Paying vendor {detail.purchaseOrder.vendorName} against purchase order {detail.purchaseOrder.poNumber}.</Notice>}
        <Notice>Record a payment after the funds have been sent through Bank78. This API action records the payment and its reference; it does not initiate a bank transfer.</Notice>
        {!confirm ? <>
          <h3 className="finance-detail-heading">Approved items</h3>
          {detail.items?.length ? detail.items.map((item, index) => <div key={`${item.itemName}-${index}`} className="finance-details-grid"><div><span>{item.itemName}</span><b>{item.quantity} × {money(item.unitPrice)}</b></div>{item.specifications && <div><span>Specifications</span><b>{item.specifications}</b></div>}</div>) : <p>No line items were returned by the API.</p>}
          <h3 className="finance-detail-heading">Payment history</h3>
          {detail.payments?.length ? <ol className="finance-trail">{detail.payments.map((item) => <li key={item.id}><b>{money(item.amount)} · {item.status}</b><small>{item.reference || 'No reference'} · {dateTime(item.completedAt || item.initiatedAt)}</small></li>)}</ol> : <p>No payments are recorded yet.</p>}
          <div className="finance-details-grid"><div><span>Approved total</span><b>{money(detail.totalAmount)}</b></div><div><span>Already recorded</span><b>{money(paid)}</b></div><div className="finance-detail-wide"><span>Remaining</span><b>{money(remaining)}</b></div></div>
          <div className="finance-sticky-actions"><Button disabled={remaining <= 0} onClick={() => { setError(''); setConfirm(true) }}>Record payment</Button><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>Back to payments</Button></div>
        </> : <>
          <h3 className="finance-detail-heading">Confirm payment record</h3>
          <Field label={`Amount (${currency})`} type="number" min="0.01" step="0.01" max={remaining} value={amount} onChange={(event) => setAmount(event.target.value)} />
          <Field label="Bank reference (optional)" value={reference} onChange={(event) => setReference(event.target.value)} />
          <p className="finance-footnote">The server checks your account permissions and prevents duplicate submissions.</p>
          <div className="finance-sticky-actions"><Button disabled={saving || !amount} onClick={submit}>{saving ? 'Saving…' : `Record ${money(Number(amount))}`}</Button><Button variant="secondary" disabled={saving} onClick={() => setConfirm(false)}>Back</Button></div>
        </>}
      </>}
    </aside>
  </div>
}
export default PayOutPage
