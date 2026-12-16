import { useEffect, useRef, useState } from 'react'
import { Button, Field, Notice } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { apiItems } from '../../services/useApiResource.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'
import RequestAttachmentPreview from '../../components/RequestAttachmentPreview.jsx'
import '../../styles/request-upload-preview.css'

const emptyItem = () => ({ itemName: '', specifications: '', quantity: '1', unitPrice: '' })

function formatAmount(value) {
  const normalized = String(value ?? '').replace(/,/g, '')
  if (!normalized) return ''
  const [whole, fraction] = normalized.split('.')
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fraction === undefined ? groupedWhole : `${groupedWhole}.${fraction}`
}

function cleanAmountInput(value) {
  const normalized = String(value ?? '').replace(/,/g, '').replace(/[^\d.]/g, '')
  const decimalAt = normalized.indexOf('.')
  if (decimalAt === -1) return normalized
  return `${normalized.slice(0, decimalAt + 1)}${normalized.slice(decimalAt + 1).replace(/\./g, '').slice(0, 2)}`
}

function MakeRequestPage({ onNavigate, onSelectRequest, onClose, onComplete, role = 'employee', resubmitRequest = null, onResubmitted }) {
  const rejectedResubmission = resubmitRequest?.status === 'Rejected' && Boolean(resubmitRequest?.canResubmit)
  const textOnlyResubmission = Boolean(resubmitRequest) && !rejectedResubmission
  const needsProcurementFields = !resubmitRequest || rejectedResubmission
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [categoryError, setCategoryError] = useState('')
  const [values, setValues] = useState(() => ({
    title: resubmitRequest?.title || '',
    categoryId: resubmitRequest?.categoryId || '',
    reason: resubmitRequest?.description || '',
    justification: resubmitRequest?.justification || '',
  }))
  const [items, setItems] = useState(() => resubmitRequest?.items?.length
    ? resubmitRequest.items.map((item) => ({
      itemName: item.itemName || '',
      specifications: item.specifications || '',
      quantity: String(item.quantity ?? 1),
      unitPrice: String(item.unitPrice ?? ''),
    }))
    : [emptyItem()])
  const [files, setFiles] = useState([])
  const file = files.find((item) => item.type.startsWith('image/') || /\.(jpe?g|png)$/i.test(item.name)) || files[0] || null
  const [imagePreviewUrl, setImagePreviewUrl] = useState('')
  const [attachmentPreviewOpen, setAttachmentPreviewOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fileError, setFileError] = useState('')
  const [created, setCreated] = useState(null)
  const [didResubmit, setDidResubmit] = useState(false)
  const submitting = useRef(false)
  const errorRef = useRef(null)
  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }))
  const updateItem = (index, key, value) => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item))
  const totalAmount = Math.round(items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0) * 100) / 100
  const close = () => {
    if (onClose) onClose()
    else onNavigate(role, role === 'superadmin' ? 'overview' : 'home')
  }
  const dialogRef = useDialogAccessibility({ onEscape: () => { if (!saving) close() }, open: !attachmentPreviewOpen })

  useEffect(() => {
    if (!file || !(file.type.startsWith('image/') || /\.(jpe?g|png)$/i.test(file.name))) {
      setImagePreviewUrl('')
      return undefined
    }
    const objectUrl = URL.createObjectURL(file)
    setImagePreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  useEffect(() => {
    if (!error && !fileError) return
    const alert = errorRef.current
    if (!alert) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    alert.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' })
    alert.focus({ preventScroll: true })
  }, [error, fileError])

  useEffect(() => {
    if (!needsProcurementFields) return undefined
    let active = true
    setCategoriesLoading(true)
    workflowApi.categories().then((result) => {
      if (!active) return
      const rows = apiItems(result)
      setCategories(rows)
      setValues((current) => ({ ...current, categoryId: rows.some((item) => item.id === current.categoryId) ? current.categoryId : '' }))
      setCategoryError('')
    }).catch((requestError) => {
      if (active) { setCategories([]); setCategoryError(requestError.message || 'Categories could not be loaded.') }
    }).finally(() => { if (active) setCategoriesLoading(false) })
    return () => { active = false }
  }, [needsProcurementFields, resubmitRequest?.id])

  const changeUnitPrice = (index, event) => {
    const target = event.currentTarget
    const rawValue = target.value
    const caret = target.selectionStart ?? rawValue.length
    const value = cleanAmountInput(rawValue)
    const caretValue = cleanAmountInput(rawValue.slice(0, caret))
    const nextCaret = formatAmount(caretValue).length
    updateItem(index, 'unitPrice', value)
    requestAnimationFrame(() => {
      if (document.activeElement === target) target.setSelectionRange(nextCaret, nextCaret)
    })
  }
  const changeAttachment = (event) => {
    const selectedFiles = [...(event.target.files || [])]
    setFileError('')
    if (!selectedFiles.length) return
    if (files.length + selectedFiles.length > 10) {
      setFileError('Attach up to 10 supporting documents to one request.')
      event.target.value = ''
      return
    }
    const allowedExtensions = /\.(pdf|docx?|jpe?g|png)$/i
    const invalid = selectedFiles.find((selectedFile) => !allowedExtensions.test(selectedFile.name) || selectedFile.size > 20 * 1024 * 1024)
    if (invalid) {
      setFileError(!allowedExtensions.test(invalid.name)
        ? `${invalid.name} isn’t a supported file. Choose a PDF, Word document or image (JPG or PNG).`
        : `${invalid.name} is larger than 20 MB. Choose a smaller file.`)
      event.target.value = ''
      return
    }
    setFiles((current) => [...current, ...selectedFiles.filter((selectedFile) => !current.some((item) => item.name === selectedFile.name && item.size === selectedFile.size))])
    event.target.value = ''
  }
  const adjustUnitPrice = (index, direction) => {
    const current = Number(items[index]?.unitPrice) || 0
    if (current === 0 && direction < 0) return
    const next = Math.max(0.01, Math.round((current + direction * 0.01) * 100) / 100)
    updateItem(index, 'unitPrice', next ? next.toFixed(2) : '')
  }

  const send = async (event) => {
    event.preventDefault()
    if (submitting.current) return
    setError('')
    if (fileError) { setError(fileError); return }
    if (!values.title.trim() || !values.reason.trim() || (needsProcurementFields && !values.justification.trim())) { setError('Enter a request title and the required description details.'); return }
    if (needsProcurementFields && !values.categoryId) { setError('Choose a request category before sending.'); return }
    if (needsProcurementFields && items.some((item) => !item.itemName.trim() || !item.specifications.trim() || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 2147483647 || !Number.isFinite(Number(item.unitPrice)) || Number(item.unitPrice) <= 0)) { setError('Complete every item with its name, specifications, a whole-number quantity and a valid unit price.'); return }
    if (needsProcurementFields && (!Number.isFinite(totalAmount) || totalAmount <= 0)) { setError('The total must be a valid amount greater than zero.'); return }

    submitting.current = true
    setSaving(true)
    const payload = textOnlyResubmission
      ? { title: values.title.trim(), description: values.reason.trim(), justification: values.justification.trim() || null }
      : {
        title: values.title.trim(),
        categoryId: values.categoryId,
        description: values.reason.trim(),
        justification: values.justification.trim(),
        totalAmount,
        currency: 'NGN',
        items: items.map((item) => ({ itemName: item.itemName.trim(), specifications: item.specifications.trim(), quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })),
      }
    try {
      let savedRequest
      if (resubmitRequest?.id) {
        const result = rejectedResubmission
          ? await workflowApi.resubmitRejectedRequest(resubmitRequest.id, payload)
          : await workflowApi.resubmitRequest(resubmitRequest.id, payload)
        const resultRequest = result?.request || result
        savedRequest = {
          ...resubmitRequest,
          ...payload,
          ...resultRequest,
          id: resultRequest?.id || resultRequest?.requestId || resubmitRequest.id,
          status: resultRequest?.status || 'InReview',
        }
        setDidResubmit(true)
      } else {
        const result = await workflowApi.submitProcurement(payload)
        savedRequest = result?.request || result
        const id = savedRequest?.id || savedRequest?.requestId
        if (id) onSelectRequest?.({ id })
      }
      onComplete?.(savedRequest)

      const id = savedRequest?.id || savedRequest?.requestId
      if (files.length && id) {
        try {
          if (files.length === 1) await workflowApi.uploadAttachment(id, files[0])
          else await workflowApi.uploadAttachments(id, files)
        } catch (uploadError) {
          setError(`The request was saved, but its supporting documents could not be uploaded: ${uploadError.message || 'please try again from the request page.'} Open the request and try again.`)
        }
      }
      if (resubmitRequest?.id) onResubmitted?.(savedRequest)
      setCreated(savedRequest)
    } catch (requestError) {
      setError(requestError.message || `The API could not ${resubmitRequest ? 'resubmit' : 'submit'} this request.`)
    } finally { submitting.current = false; setSaving(false) }
  }

  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <aside ref={dialogRef} tabIndex={-1} className="employee-request-drawer" role="dialog" aria-modal="true" aria-label={created ? (didResubmit ? 'Request resubmitted' : 'Request submitted') : (resubmitRequest ? 'Edit and resubmit request' : 'Make a request')}>
      <div className="employee-drawer-heading"><div><h2>{created ? (didResubmit ? 'Request resubmitted' : 'Request submitted') : (resubmitRequest ? 'Edit and resubmit request' : 'Make a request')}</h2></div><button type="button" className="employee-drawer-close" aria-label="Close" onClick={close}>×</button></div>
      {!created && <form noValidate onSubmit={send} className="employee-request-form">
        {(error || fileError) && <p ref={errorRef} tabIndex={-1} role="alert" className="employee-form-error employee-form-error-top">{error || fileError}</p>}
        <Field label="Request title" placeholder="What do you need?" value={values.title} onChange={update('title')} required maxLength={200} />
        {needsProcurementFields && <>
        <Field as="select" label="Category" value={values.categoryId} onChange={update('categoryId')} options={[{ value: '', label: 'Choose a category' }, ...categories.map((item) => ({ value: item.id, label: item.name }))]} disabled={categoriesLoading || categories.length === 0} required />
        <section style={{ display: 'grid', gap: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}><b>Items</b><Button type="button" variant="secondary" onClick={() => setItems((current) => [...current, emptyItem()])}>Add item</Button></div>{items.map((item, index) => <div key={index} style={{ display: 'grid', gap: 10, padding: 12, border: '1px solid var(--line)', borderRadius: 14 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b>Item {index + 1}</b>{items.length > 1 && <button type="button" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} style={{ border: 0, background: 'transparent', color: 'var(--muted)', cursor: 'pointer' }}>Remove</button>}</div><Field label="Item name" value={item.itemName} onChange={(event) => updateItem(index, 'itemName', event.target.value)} required maxLength={250} /><Field label="Specifications" value={item.specifications} onChange={(event) => updateItem(index, 'specifications', event.target.value)} required maxLength={4000} /><div className="employee-form-pair"><Field label="Quantity" type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(index, 'quantity', event.target.value)} required /><label style={{ display: 'grid', gap: 7, color: 'var(--ink)', font: '600 12px/1.4 Inter,sans-serif' }}><span>Unit price (₦)</span><span style={{ position: 'relative', display: 'block' }}><input type="text" inputMode="decimal" role="spinbutton" aria-label={`Unit price for item ${index + 1}`} aria-valuemin="0.01" aria-valuenow={item.unitPrice ? Number(item.unitPrice) : undefined} min="0.01" step="0.01" value={formatAmount(item.unitPrice)} onChange={(event) => changeUnitPrice(index, event)} onKeyDown={(event) => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); adjustUnitPrice(index, event.key === 'ArrowUp' ? 1 : -1) } }} required style={{ width: '100%', minHeight: 46, padding: '0 38px 0 13px', border: '1px solid var(--line)', borderRadius: 14, background: 'var(--surface)', color: 'var(--ink)', font: '400 14px Inter,sans-serif', outlineColor: 'var(--teal)' }} /><span style={{ position: 'absolute', top: 4, right: 5, bottom: 4, display: 'grid', gridTemplateRows: '1fr 1fr', width: 25 }}><button type="button" aria-label={`Increase unit price for item ${index + 1}`} onMouseDown={(event) => event.preventDefault()} onClick={() => adjustUnitPrice(index, 1)} style={{ padding: 0, border: 0, borderRadius: '5px 5px 0 0', background: 'var(--status-muted-bg)', color: 'var(--muted)', fontSize: 9, lineHeight: 1, cursor: 'pointer' }}>▲</button><button type="button" aria-label={`Decrease unit price for item ${index + 1}`} onMouseDown={(event) => event.preventDefault()} onClick={() => adjustUnitPrice(index, -1)} style={{ padding: 0, border: 0, borderRadius: '0 0 5px 5px', background: 'var(--status-muted-bg)', color: 'var(--muted)', fontSize: 9, lineHeight: 1, cursor: 'pointer' }}>▼</button></span></span></label></div><small style={{ color: 'var(--muted)' }}>Line total: ₦{((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)).toLocaleString()}</small></div>)}<b>Total: ₦{totalAmount.toLocaleString()}</b></section>
        </>}
        {needsProcurementFields && categoriesLoading && <p className="employee-optional">Loading active categories…</p>}
        {needsProcurementFields && categoryError && <Notice tone="warning">{categoryError}</Notice>}
        {needsProcurementFields && !categoriesLoading && !categoryError && categories.length === 0 && <Notice>No active request categories are available yet. Ask an administrator to set up categories and approval rules.</Notice>}
        {textOnlyResubmission && <Notice tone="info">This request was returned for changes. You can update its title and written details; the amount, category, items and approval route will stay as submitted.</Notice>}
        {rejectedResubmission && <Notice tone="info">This request can be resubmitted. Update its category, amount, items or written details; it will go through the approval flow again.</Notice>}
        {resubmitRequest?.lastDecision?.reason && <Notice tone="warning">Last approver’s reason: {resubmitRequest.lastDecision.reason}</Notice>}
        <div className="employee-attachment-control">
          <label className="employee-upload-button">⇧ <span>{files.length ? 'Add more supporting documents' : 'Add supporting documents'}</span><input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png" onChange={changeAttachment} /></label>
          {files.length > 0 && <div className="employee-attachment-selected" role="status" aria-live="polite">
            {imagePreviewUrl
              ? <button type="button" className="employee-attachment-image-button" onClick={() => setAttachmentPreviewOpen(true)} aria-label={`View ${file.name} full size`}>
                <img src={imagePreviewUrl} alt={`Uploaded image: ${file.name}`} />
                <span>Click to enlarge</span>
              </button>
              : <span className="employee-attachment-file-icon" aria-hidden="true">▤</span>}
            <div className="employee-attachment-file-details"><strong>{files.length} supporting {files.length === 1 ? 'document' : 'documents'}</strong><span>{files.map((item) => `${item.name} · ${(item.size / (1024 * 1024)).toFixed(2)} MB`).join(' | ')}</span></div>
            <button type="button" className="employee-attachment-remove" onClick={() => { setFiles([]); setAttachmentPreviewOpen(false) }}>Remove all</button>
          </div>}
        </div>
        <p className="employee-optional">Attach up to 10 PDFs, Word documents or images (JPG or PNG), up to 20 MB each. Other file types aren’t supported.</p>
        <Field as="textarea" label="Description" value={values.reason} onChange={update('reason')} required maxLength={4000} style={{ minHeight: 90, padding: 12, resize: 'vertical' }} />
        <Field as="textarea" label="Why do you need these items?" value={values.justification} onChange={update('justification')} required={needsProcurementFields} maxLength={4000} style={{ minHeight: 90, padding: 12, resize: 'vertical' }} />
        <Button type="submit" disabled={saving || (needsProcurementFields && (categoriesLoading || categories.length === 0))} className="employee-submit-button">{saving ? (resubmitRequest ? 'Resubmitting…' : 'Sending…') : (resubmitRequest ? 'Resubmit request' : 'Send request')}</Button>
      </form>}
      {created && <div className="employee-request-success"><span>✓</span><h3>{didResubmit ? 'Your request is back in the approval flow' : 'Your request was submitted'}</h3><p>{didResubmit ? 'We kept the same request and sent the updated details through approval again.' : 'The API accepted the request. Its status and approval path will appear when you open it.'}</p>{error && <Notice tone="warning">{error}</Notice>}<Button onClick={close}>{didResubmit ? 'Back to request' : 'View requests'}</Button></div>}
    </aside>
    {attachmentPreviewOpen && file && imagePreviewUrl && <RequestAttachmentPreview attachment={{ fileName: file.name, contentType: file.type || 'image/jpeg' }} blob={file} onClose={() => setAttachmentPreviewOpen(false)} />}
  </div>
}

export default MakeRequestPage
