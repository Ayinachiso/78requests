import { useState } from 'react'
import { Button, Field, Notice } from './ProcurementUI.jsx'
import CommaAmountField from './CommaAmountField.jsx'
import { workflowApi } from '../services/workflowApi.js'
import '../styles/request-top-up.css'

const allowedStatuses = new Set(['awaitingreconciliation', 'receiptsubmitted', 'completed'])
const inProgressStatuses = new Set(['inreview', 'moreinforequested', 'awaitingpayment'])
const key = (value) => String(value || '').replace(/[^a-z]/gi, '').toLowerCase()

function RequestTopUpPanel({ request, currentUser, onSelectRequest, onNavigate, onClose, role = 'employee', onMutation }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(null)
  const originalId = request?.topUpForId
  const originalRef = request?.topUpForReferenceNo
  const topUps = Array.isArray(request?.topUps) ? request.topUps : []
  const isRequester = String(request?.requesterId || '').toLowerCase() === String(currentUser?.id || '').toLowerCase()
  const canAskForMore = isRequester && allowedStatuses.has(key(request?.status)) && !topUps.some((item) => inProgressStatuses.has(key(item.status)))
  if (!originalId && !topUps.length && !canAskForMore && !open) return null

  function openRequest(id) {
    if (!id) return
    onSelectRequest?.({ id })
    onClose?.()
    onNavigate?.(role, 'request-detail')
  }

  async function submit(event) {
    event.preventDefault()
    const amountValue = Number(amount)
    if (!Number.isFinite(amountValue) || amountValue <= 0) { setError('Enter an amount greater than zero.'); return }
    if (reason.trim().length < 3 || reason.trim().length > 2000) { setError('Explain why you need the extra funds in 3–2,000 characters.'); return }
    setSaving(true); setError('')
    try {
      const result = await workflowApi.submitTopUp(request.id, { amount: amountValue, reason: reason.trim() })
      setSubmitted(result?.referenceNo || result?.request?.referenceNo || 'Your top-up request')
      setAmount(''); setReason(''); setOpen(false)
      onMutation?.()
    } catch (requestError) {
      setError(requestError.message || 'The request for more money could not be sent.')
    } finally { setSaving(false) }
  }

  return <section className="request-top-up-panel" aria-labelledby="request-top-up-title">
    <div className="request-top-up-heading"><div><h2 id="request-top-up-title">More money for this request</h2><p>Extra funds keep the original category and follow approval on the combined total.</p></div></div>
    {originalId && <button type="button" className="request-top-up-link" onClick={() => openRequest(originalId)}>Part of {originalRef || 'an original request'} <span aria-hidden="true">→</span></button>}
    {topUps.length > 0 && <div className="request-top-up-related" aria-label="Top-up requests">{topUps.map((item) => <button type="button" key={item.id} className="request-top-up-related-row" onClick={() => openRequest(item.id)}><span><b>{item.referenceNo || 'Top-up request'}</b><small>{item.status || 'In review'}{item.amount != null ? ` · ${new Intl.NumberFormat('en-NG', { style: 'currency', currency: request.currency || 'NGN', maximumFractionDigits: 2 }).format(item.amount)}` : ''}</small></span><span aria-hidden="true">→</span></button>)}</div>}
    {submitted && <Notice tone="success">{submitted} was sent for approval. You can follow it from the linked request above.</Notice>}
    {isRequester && allowedStatuses.has(key(request?.status)) && topUps.some((item) => inProgressStatuses.has(key(item.status))) && <Notice>A top-up is already being approved or paid. You can request more once it is finished.</Notice>}
    {canAskForMore && !open && <Button type="button" variant="secondary" className="request-top-up-open" onClick={() => { setError(''); setOpen(true) }}>Request more money</Button>}
    {open && <form className="request-top-up-form" onSubmit={submit}>
      {error && <p className="request-top-up-error" role="alert">{error}</p>}
      <CommaAmountField label={`Extra amount (${request.currency || 'NGN'})`} min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
      <Field as="textarea" label="Why is more money needed?" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={2000} rows={3} required placeholder="Explain the change in cost" />
      <p className="request-top-up-hint">The API creates a request with one line item. It uses the original category and routes approval using the combined total.</p>
      <div className="request-top-up-actions"><Button type="submit" disabled={saving}>{saving ? 'Sending…' : 'Send top-up request'}</Button><Button type="button" variant="secondary" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>}
  </section>
}

export default RequestTopUpPanel
