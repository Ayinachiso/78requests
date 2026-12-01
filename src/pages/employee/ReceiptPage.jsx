import { useEffect, useState } from 'react'
import { Button, Field, PageTitle, Surface, Notice } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { requestReference, requestTitle, requestMoney } from '../../services/requestPresentation.js'

function ReceiptPage({ onNavigate, requestId }) {
  const [request, setRequest] = useState(null)
  const [file, setFile] = useState(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(Boolean(requestId))
  const [saving, setSaving] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!requestId) { setLoading(false); return }
    let active = true
    workflowApi.request(requestId).then((result) => { if (active) setRequest(result) }).catch((requestError) => { if (active) setError(requestError.message || 'Request details could not be loaded.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId])

  const submit = async (event) => {
    event.preventDefault()
    if (!requestId) { setError('Open a request first, then choose Add a receipt.'); return }
    if (!file || !Number(amount) || Number(amount) <= 0) { setError('Choose a receipt file and enter the amount paid.'); return }
    setSaving(true); setError('')
    try { await workflowApi.uploadReceipt(requestId, file, Number(amount), note.trim()); setSent(true) }
    catch (requestError) { setError(requestError.message || 'The receipt could not be uploaded.') }
    finally { setSaving(false) }
  }

  return <>
    <PageTitle eyebrow={<button type="button" onClick={() => onNavigate('employee', 'request-detail')} style={{ padding: 0, border: 0, background: 'transparent', color: '#5A607A', cursor: 'pointer' }}>Request details / Add receipt</button>} title="Add a receipt" description={request ? `${requestReference(request)} · ${requestTitle(request)}` : 'Upload the receipt for a request awaiting reconciliation.'} />
    {sent ? <Surface style={{ maxWidth: 620, margin: '24px auto', textAlign: 'center', padding: 32 }}><h2 style={{ margin: 0, font: '700 23px Sora,sans-serif' }}>Receipt uploaded</h2><p style={{ margin: '9px 0 20px', color: '#5A607A', font: '400 13px/1.6 Inter,sans-serif' }}>The API accepted the receipt for {requestReference(request)}.</p><Button onClick={() => onNavigate('employee', 'request-detail')}>Back to request</Button></Surface> : <Surface style={{ maxWidth: 700 }}>
      {loading && <Notice>Loading request from the API…</Notice>}
      {!loading && !requestId && <Notice tone="warning">Select a request that is awaiting reconciliation before uploading its receipt.</Notice>}
      {request && <Notice>Request: {requestReference(request)} · {requestTitle(request)}{requestMoney(request) ? ` · ${requestMoney(request)}` : ''}</Notice>}
      {error && <p role="alert" className="employee-form-error">{error}</p>}
      <form onSubmit={submit}>
        <div style={{ display: 'grid', gap: 15, marginTop: 18 }}>
          <label style={{ display: 'grid', gap: 8, color: '#141414', font: '600 12px Inter,sans-serif' }}>Receipt file<input required type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(event) => setFile(event.target.files?.[0] || null)} style={{ padding: 14, border: '1px dashed #E6E2D9', borderRadius: 14, background: '#fafaf8' }} /><span style={{ color: '#5A607A', fontWeight: 400 }}>Select the supporting receipt file.</span></label>
          <Field label="Amount paid" type="number" min="0.01" step="0.01" placeholder="Enter the total paid" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <Field as="textarea" label="Note for Finance (optional)" placeholder="Add useful details about this payment" value={note} onChange={(event) => setNote(event.target.value)} style={{ minHeight: 90, padding: 12 }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 20 }}><Button type="button" variant="secondary" onClick={() => onNavigate('employee', 'request-detail')}>Cancel</Button><Button type="submit" disabled={saving || loading || !requestId}>{saving ? 'Uploading…' : 'Send receipt'}</Button></div>
      </form>
    </Surface>}
  </>
}
export default ReceiptPage
