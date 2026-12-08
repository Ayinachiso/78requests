import { useEffect, useState } from 'react'
import { Button, Field, Notice } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { apiItems } from '../../services/useApiResource.js'

const requestTypes = [
  { name: 'Procurement', description: 'Request a work purchase.' },
  { name: 'General', description: 'Send a general request for approval.' },
]

function MakeRequestPage({ onNavigate, onSelectRequest, role = 'employee' }) {
  const [type, setType] = useState('')
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [categoryError, setCategoryError] = useState('')
  const [values, setValues] = useState({ title: '', categoryId: '', amount: '', reason: '', justification: '' })
  const [items, setItems] = useState([{ itemName: '', specifications: '', quantity: '1', unitPrice: '' }])
  const [file, setFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)
  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }))
  const updateItem = (index, key, value) => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item))
  const totalAmount = items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0)
  const close = () => onNavigate(role, 'home')

  useEffect(() => {
    if (!type) return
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
  }, [type])

  const send = async (event) => {
    event.preventDefault()
    setError('')
    if (!values.title.trim() || !values.reason.trim() || (type === 'Procurement' && !values.justification.trim())) { setError('Enter a request title and the required description details.'); return }
    if (!values.categoryId) { setError('Choose a request category before sending.'); return }
    if (type === 'General' && values.amount && (!Number.isFinite(Number(values.amount)) || Number(values.amount) < 0)) { setError('Enter a valid amount.'); return }
    if (type === 'Procurement' && items.some((item) => !item.itemName.trim() || !item.specifications.trim() || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || !Number(item.unitPrice) || Number(item.unitPrice) <= 0)) { setError('Complete every item with its name, specifications, quantity and unit price.'); return }
    setSaving(true)
    try {
      const result = type === 'Procurement'
        ? await workflowApi.submitProcurement({ title: values.title.trim(), categoryId: values.categoryId, description: values.reason.trim(), justification: values.justification.trim(), totalAmount, currency: 'NGN', items: items.map((item) => ({ itemName: item.itemName.trim(), specifications: item.specifications.trim(), quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })) })
        : await workflowApi.submitGeneral({ title: values.title.trim(), description: values.reason.trim(), categoryId: values.categoryId, amount: values.amount === '' ? null : Number(values.amount) })
      const request = result?.request || result
      const id = request?.id || request?.requestId
      if (id) onSelectRequest?.({ id })
      setCreated(request)
      if (file && id) {
        // The API creates the request first; each attachment is uploaded in a separate call.
        try { await workflowApi.uploadAttachment(id, file) }
        catch (uploadError) { setError(`The request was submitted, but its attachment could not be uploaded: ${uploadError.message || 'Please open the request and try again.'}`) }
      }
    } catch (requestError) {
      setError(requestError.message || 'The API could not submit this request.')
    } finally { setSaving(false) }
  }

  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <aside className="employee-request-drawer" role="dialog" aria-modal="true" aria-label={created ? 'Request submitted' : type ? 'Make a request' : 'Choose request type'}>
      <div className="employee-drawer-heading"><div><h2>{created ? 'Request submitted' : type ? 'Make a request' : 'What kind of request?'}</h2>{!type && !created && <p>Choose a request type supported by the service.</p>}</div><button type="button" className="employee-drawer-close" aria-label="Close" onClick={close}>×</button></div>
      {!type && !created && <div className="employee-type-cards">{requestTypes.map((item) => <button key={item.name} type="button" onClick={() => setType(item.name)} className="employee-type-card"><b>{item.name}</b><span>{item.description}</span></button>)}</div>}
      {type && !created && <form onSubmit={send} className="employee-request-form">
        <div className="employee-request-type-row"><span className="employee-type-pill">{type}</span><Button type="button" variant="secondary" onClick={() => setType('')}>Change type</Button></div>
        <Field label="Request title" placeholder="What do you need?" value={values.title} onChange={update('title')} required maxLength={200} />
        <Field as="select" label="Category" value={values.categoryId} onChange={update('categoryId')} options={[{ value: '', label: 'Choose a category' }, ...categories.map((item) => ({ value: item.id, label: item.name }))]} disabled={categoriesLoading || categories.length === 0} required />
        {type === 'Procurement' && categories.find((item) => item.id === values.categoryId)?.purchasedBy === 'ProcurementOfficer' && <p className="employee-optional">This category is ordered by Procurement after approval. Finance pays the vendor and you confirm delivery.</p>}
        {type === 'General' && <p className="employee-optional">Your selected category determines the approval route for this request.</p>}
        {type === 'General' && <Field label="Amount (optional)" type="number" min="0" step="0.01" placeholder="Leave blank if not applicable" value={values.amount} onChange={update('amount')} />}
        {type === 'Procurement' && <section style={{ display: 'grid', gap: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}><b>Items</b><Button type="button" variant="secondary" onClick={() => setItems((current) => [...current, { itemName: '', specifications: '', quantity: '1', unitPrice: '' }])}>Add item</Button></div>{items.map((item, index) => <div key={index} style={{ display: 'grid', gap: 10, padding: 12, border: '1px solid var(--line)', borderRadius: 14 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b>Item {index + 1}</b>{items.length > 1 && <button type="button" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} style={{ border: 0, background: 'transparent', color: 'var(--muted)', cursor: 'pointer' }}>Remove</button>}</div><Field label="Item name" value={item.itemName} onChange={(event) => updateItem(index, 'itemName', event.target.value)} required maxLength={250} /><Field label="Specifications" value={item.specifications} onChange={(event) => updateItem(index, 'specifications', event.target.value)} required maxLength={4000} /><div className="employee-form-pair"><Field label="Quantity" type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(index, 'quantity', event.target.value)} required /><Field label="Unit price (₦)" type="number" min="0.01" step="0.01" value={item.unitPrice} onChange={(event) => updateItem(index, 'unitPrice', event.target.value)} required /></div><small style={{ color: 'var(--muted)' }}>Line total: ₦{((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)).toLocaleString()}</small></div>)}<b>Total: ₦{totalAmount.toLocaleString()}</b></section>}
        {categoriesLoading && <p className="employee-optional">Loading active categories…</p>}
        {categoryError && <Notice tone="warning">{categoryError}</Notice>}
        {!categoriesLoading && !categoryError && categories.length === 0 && <Notice>No active request categories are available yet. Ask an administrator to set up categories and approval rules.</Notice>}
        {type === 'Procurement' && <>
          <label className="employee-upload-button">⇧ <span>{file ? file.name : 'Add a supporting document'}</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.docx,.xlsx" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
        </>}
        <Field as="textarea" label="Description" value={values.reason} onChange={update('reason')} required maxLength={4000} style={{ minHeight: 90, padding: 12, resize: 'vertical' }} />
        {type === 'Procurement' && <Field as="textarea" label="Why do you need these items?" value={values.justification} onChange={update('justification')} required maxLength={4000} style={{ minHeight: 90, padding: 12, resize: 'vertical' }} />}
        {error && !created && <p role="alert" className="employee-form-error">{error}</p>}
        <Button type="submit" disabled={saving || categoriesLoading || categories.length === 0} className="employee-submit-button">{saving ? 'Sending…' : 'Send request'}</Button>
      </form>}
      {created && <div className="employee-request-success"><span>✓</span><h3>Your request was submitted</h3><p>The API accepted the request. Its status and approval path will appear when you open it.</p>{error && <Notice tone="warning">{error}</Notice>}<Button onClick={() => { if (created.id || created.requestId) onNavigate(role, role === 'finance' ? 'own-requests' : 'requests'); else onNavigate(role, 'requests') }}>View requests</Button></div>}
    </aside>
  </div>
}
export default MakeRequestPage
