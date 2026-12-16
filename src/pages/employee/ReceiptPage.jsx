import { useEffect, useRef, useState } from 'react'
import { Button, Field, PageTitle, Surface, Notice } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { requestReference, requestTitle, requestMoney } from '../../services/requestPresentation.js'
import CommaAmountField from '../../components/CommaAmountField.jsx'

function ReceiptPage({ onNavigate, requestId, role = 'employee', currentUser }) {
  const backToRequest = () => onNavigate(role, 'request-detail')
  const [request, setRequest] = useState(null)
  const [file, setFile] = useState(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [fileError, setFileError] = useState('')
  const [loading, setLoading] = useState(Boolean(requestId))
  const [saving, setSaving] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const errorRef = useRef(null)

  useEffect(() => {
    if (!requestId) { setLoading(false); return }
    let active = true
    workflowApi.request(requestId).then((result) => { if (active) setRequest(result) }).catch((requestError) => { if (active) setError(requestError.message || 'Request details could not be loaded.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])

  useEffect(() => {
    if (!error && !fileError) return
    const alert = errorRef.current
    if (!alert) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    alert.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' })
    alert.focus({ preventScroll: true })
  }, [error, fileError])

  const submit = async (event) => {
    event.preventDefault()
    if (!requestId) { setError('Open a request first, then choose Add a receipt.'); return }
    if (fileError) { setError(fileError); return }
    if (!file || !Number.isFinite(Number(amount)) || Number(amount) <= 0) { setError('Choose a receipt file and enter an amount paid greater than zero.'); return }
    setSaving(true); setError('')
    try { await workflowApi.uploadReceipt(requestId, file, Number(amount), note.trim()); setSent(true) }
    catch (requestError) { setError(requestError.message || 'The receipt could not be uploaded.') }
    finally { setSaving(false) }
  }

  const chooseReceipt = (event) => {
    const selected = event.target.files?.[0] || null
    setFile(null)
    setFileError('')
    setError('')
    if (!selected) return
    if (!/\.(pdf|jpe?g|png)$/i.test(selected.name)) {
      setFileError('Choose a PDF, JPG or PNG receipt. Other file types aren’t supported.')
      event.target.value = ''
      return
    }
    if (selected.size > 20 * 1024 * 1024) {
      setFileError('This receipt is larger than 20 MB. Choose a smaller file.')
      event.target.value = ''
      return
    }
    setFile(selected)
  }

  return <>
    <PageTitle eyebrow={<button type="button" onClick={backToRequest} style={{ padding: 0, border: 0, background: 'transparent', color: '#5A607A', cursor: 'pointer' }}>Request details / Add receipt</button>} title="Add a receipt" description={request ? `${requestReference(request)} · ${requestTitle(request)}` : 'Upload the receipt for a request awaiting reconciliation.'} />
    {sent ? <Surface style={{ maxWidth: 620, margin: '24px auto', textAlign: 'center', padding: 32 }}><h2 style={{ margin: 0, font: '700 23px Sora,sans-serif' }}>Receipt uploaded</h2><p style={{ margin: '9px 0 20px', color: '#5A607A', font: '400 13px/1.6 Inter,sans-serif' }}>The API accepted the receipt for {requestReference(request)}.</p><Button onClick={backToRequest}>Back to request</Button></Surface> : <Surface style={{ maxWidth: 700 }}>
      {loading && <Notice>Loading request from the API…</Notice>}
      {!loading && !requestId && <Notice tone="warning">Select a request that is awaiting reconciliation before uploading its receipt.</Notice>}
      {request && <Notice>Request: {requestReference(request)} · {requestTitle(request)}{requestMoney(request) ? ` · ${requestMoney(request)}` : ''}{(request.requester?.fullName || request.requester) ? ` · Requested by ${request.requester?.fullName || request.requester}` : ''}{request.requester?.email || request.requesterEmail || (String(request.requesterId || '').toLowerCase() === String(currentUser?.id || '').toLowerCase() ? currentUser?.email : '') ? ` · ${request.requester?.email || request.requesterEmail || currentUser?.email}` : ''}</Notice>}
      {(error || fileError) && <p ref={errorRef} tabIndex={-1} role="alert" className="employee-form-error employee-form-error-top">{error || fileError}</p>}
      <form noValidate onSubmit={submit}>
        <div style={{ display: 'grid', gap: 15, marginTop: 18 }}>
          <label style={{ display: 'grid', gap: 8, color: '#141414', font: '600 12px Inter,sans-serif' }}>Receipt file<input required type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={chooseReceipt} aria-invalid={Boolean(fileError)} style={{ padding: 14, border: '1px dashed #E6E2D9', borderRadius: 14, background: '#fafaf8' }} /><span style={{ color: '#5A607A', fontWeight: 400 }}>Select a PDF, JPG or PNG receipt, up to 20 MB.</span></label>
          <CommaAmountField label="Amount paid" min="0.01" step="0.01" placeholder="Enter the total paid" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <Field as="textarea" label="Note for Finance (optional)" placeholder="Add useful details about this payment" value={note} onChange={(event) => setNote(event.target.value)} style={{ minHeight: 90, padding: 12 }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 20 }}><Button type="button" variant="secondary" onClick={backToRequest}>Cancel</Button><Button type="submit" disabled={saving || loading || !requestId}>{saving ? 'Uploading…' : 'Send receipt'}</Button></div>
      </form>
    </Surface>}
  </>
}
export default ReceiptPage
