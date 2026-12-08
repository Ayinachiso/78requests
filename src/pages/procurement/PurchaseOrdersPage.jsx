import { useEffect, useMemo, useState } from 'react'
import { Button, Field, PageTitle, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { apiItems } from '../../services/useApiResource.js'
import { dateTime, requestMoney, requestReference, requestTitle } from '../../services/requestPresentation.js'

function PurchaseOrdersPage() {
  const [queue, setQueue] = useState([])
  const [orders, setOrders] = useState([])
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState({ vendorName: '', expectedDelivery: '', notes: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [minimumDate] = useState(() => new Date().toISOString().slice(0, 10))

  async function load() {
    const [queueResult, orderResult] = await Promise.allSettled([workflowApi.purchaseOrderQueue(), workflowApi.purchaseOrders({ page: 1, pageSize: 100 })])
    if (queueResult.status === 'fulfilled') setQueue(apiItems(queueResult.value))
    else setError(queueResult.reason?.message || 'The purchase order queue could not be loaded.')
    if (orderResult.status === 'fulfilled') setOrders(apiItems(orderResult.value))
    else setOrders([])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openOrders = useMemo(() => orders.filter((order) => !['Delivered', 'Cancelled'].includes(order.status)), [orders])
  async function createOrder(event) {
    event.preventDefault()
    if (!selected) return
    setBusy(true); setError(''); setNotice('')
    try {
      await workflowApi.createPurchaseOrder({ requestId: selected.id || selected.requestId, vendorName: form.vendorName.trim(), expectedDelivery: form.expectedDelivery ? new Date(`${form.expectedDelivery}T00:00:00.000Z`).toISOString() : null, notes: form.notes.trim() || null })
      setSelected(null); setForm({ vendorName: '', expectedDelivery: '', notes: '' }); setNotice('Purchase order created. The request is now in Finance’s payment queue.'); await load()
    } catch (requestError) { setError(requestError.message || 'The purchase order could not be created.') }
    finally { setBusy(false) }
  }
  async function orderAction(order, action) {
    setBusy(true); setError(''); setNotice('')
    try {
      if (action === 'ship') await workflowApi.shipPurchaseOrder(order.id)
      else {
        const reason = window.prompt('Why is this purchase order being cancelled?')
        if (!reason?.trim()) { setBusy(false); return }
        await workflowApi.cancelPurchaseOrder(order.id, reason.trim())
      }
      setNotice(action === 'ship' ? 'Vendor shipment recorded.' : 'Purchase order cancelled. The request returned to the ordering queue.')
      await load()
    } catch (requestError) { setError(requestError.message || 'The purchase order could not be updated.') }
    finally { setBusy(false) }
  }

  return <>
    <PageTitle title="Purchase orders" description="Create and track vendor orders after procurement requests finish approval." />
    {error && <p role="alert" style={{ color: 'var(--error-text)' }}>{error}</p>}{notice && <p role="status" style={{ color: 'var(--status-ok-fg)' }}>{notice}</p>}
    <div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
      <Surface><h2 style={{ marginTop: 0 }}>Requests needing an order</h2><p style={{ color: 'var(--muted)', fontSize: 12 }}>Only approved requests assigned to Procurement appear here.</p>{loading ? <p role="status">Loading queue…</p> : queue.length ? queue.map((request) => <div key={request.id || request.requestId} style={{ padding: '13px 0', borderTop: '1px solid var(--line-soft)' }}><b>{requestTitle(request)}</b><p style={{ margin: '5px 0 10px', color: 'var(--muted)', fontSize: 12 }}>{requestReference(request)} · {request.requester?.fullName || request.requester || 'Requester'} · {requestMoney(request)}</p><Button disabled={busy} onClick={() => { setSelected(request); setForm({ vendorName: '', expectedDelivery: '', notes: '' }) }}>Create purchase order</Button></div>) : <p className="finance-empty-state">No requests are waiting for a purchase order.</p>}</Surface>
      <Surface><h2 style={{ marginTop: 0 }}>Open orders</h2>{openOrders.length ? openOrders.map((order) => <div key={order.id} style={{ padding: '13px 0', borderTop: '1px solid var(--line-soft)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{order.poNumber} · {order.vendorName}</b><StatusPill>{order.status}</StatusPill></div><p style={{ margin: '5px 0', color: 'var(--muted)', fontSize: 12 }}>{order.requestTitle} · {order.referenceNo} · {requestMoney(order)}</p><p style={{ margin: '5px 0 10px', color: 'var(--muted)', fontSize: 11 }}>Expected delivery: {dateTime(order.expectedDelivery)}</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{order.status === 'Ordered' && <Button disabled={busy} onClick={() => orderAction(order, 'ship')}>Mark shipped</Button>}{order.status === 'Ordered' && <Button variant="secondary" disabled={busy} onClick={() => orderAction(order, 'cancel')}>Cancel order</Button>}</div></div>) : <p className="finance-empty-state">No open purchase orders.</p>}</Surface>
    </div>
    {selected && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setSelected(null) }} style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(15,20,17,.48)' }}><section role="dialog" aria-modal="true" aria-label="Create purchase order" style={{ width: 'min(100%, 520px)', padding: 24, border: '1px solid var(--line)', borderRadius: 20, background: 'var(--surface)', color: 'var(--ink)' }}><header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, marginBottom: 16 }}><h2 style={{ margin: 0 }}>Order {requestTitle(selected)}</h2><button type="button" aria-label="Close purchase order form" title="Close" disabled={busy} onClick={() => setSelected(null)} style={{ width: 36, height: 36, flex: '0 0 auto', border: '1px solid var(--line)', borderRadius: '50%', background: 'var(--surface)', color: 'var(--ink)', fontSize: 21, lineHeight: 1, cursor: 'pointer' }}>×</button></header><form onSubmit={createOrder} style={{ display: 'grid', gap: 12 }}><Field label="Vendor name" required maxLength={200} value={form.vendorName} onChange={(event) => setForm({ ...form, vendorName: event.target.value })} /><Field label="Expected delivery (optional)" type="date" min={minimumDate} value={form.expectedDelivery} onChange={(event) => setForm({ ...form, expectedDelivery: event.target.value })} /><Field as="textarea" label="Notes (optional)" maxLength={2000} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /><div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button type="button" variant="secondary" disabled={busy} onClick={() => setSelected(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create order'}</Button></div></form></section></div>}
  </>
}

export default PurchaseOrdersPage
