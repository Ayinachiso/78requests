import { useEffect, useState } from 'react'
import { workflowApi } from '../services/workflowApi.js'
import { apiItems } from '../services/useApiResource.js'
import RequestAttachmentPreview from './RequestAttachmentPreview.jsx'
import '../styles/request-receipts.css'

function money(amount, currency = 'NGN') {
  if (amount == null) return ''
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount) }
  catch { return `${amount} ${currency}` }
}

function RequestReceiptsPanel({ requestId, currency = 'NGN', refreshKey = 0 }) {
  const [receipts, setReceipts] = useState([])
  const [loading, setLoading] = useState(Boolean(requestId))
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    if (!requestId) { setReceipts([]); setLoading(false); return undefined }
    let active = true
    setLoading(true); setError('')
    workflowApi.receipts(requestId).then((result) => {
      if (active) setReceipts(apiItems(result))
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Receipts could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId, refreshKey])

  async function openReceipt(receipt) {
    setError('')
    try {
      const blob = await workflowApi.downloadReceipt(requestId, receipt.id, true)
      setPreview({ attachment: { fileName: receipt.fileName || 'Receipt', contentType: receipt.contentType }, blob })
    } catch (requestError) { setError(requestError.message || 'This receipt could not be opened.') }
  }

  return <section className="request-receipts-panel" aria-labelledby="request-receipts-title">
    <div className="request-receipts-heading"><div><h2 id="request-receipts-title">Receipts</h2><p>Payment evidence attached to this request.</p></div>{receipts.length > 0 && <span>{receipts.length} {receipts.length === 1 ? 'file' : 'files'}</span>}</div>
    {loading ? <p className="request-receipts-empty" role="status">Loading receipts…</p>
      : error ? <p className="request-receipts-error" role="alert">{error}</p>
        : receipts.length ? <ul className="request-receipts-list">{receipts.map((receipt) => <li key={receipt.id}>
          <span className="request-receipt-icon" aria-hidden="true">▤</span>
          <span className="request-receipt-copy"><b>{receipt.fileName || 'Receipt'}</b><small>{money(receipt.amount, currency)}{receipt.uploadedAt ? ` · ${new Date(receipt.uploadedAt).toLocaleString()}` : ''}</small>{receipt.note && <small>{receipt.note}</small>}</span>
          <button type="button" onClick={() => openReceipt(receipt)}>View</button>
        </li>)}</ul>
          : <p className="request-receipts-empty">No receipts have been uploaded yet.</p>}
    {preview && <RequestAttachmentPreview attachment={preview.attachment} blob={preview.blob} onClose={() => setPreview(null)} />}
  </section>
}

export default RequestReceiptsPanel
