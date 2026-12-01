import { useState } from 'react'
import { Button, Metric, PageTitle, Surface, StatusPill } from '../../components/ProcurementUI.jsx'
import { tokens } from '../../styles/tokens.js'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestTitle, initials } from '../../services/requestPresentation.js'

function RequestRow({ item, onClick }) {
  const person = item.requester?.fullName || item.requester?.name || ''
  return <button type="button" onClick={() => onClick?.(item)} className="finance-request-row">
    <span className="finance-avatar" aria-hidden="true">{initials(person)}</span>
    <span className="finance-row-copy"><b>{requestTitle(item)}</b><span><i>{item.requestType || '—'}</i>{person} {requestMoney(item)}</span></span>
    <span className="finance-row-status"><StatusPill>{item.status || '—'}</StatusPill></span><span className="finance-arrow" aria-hidden="true">→</span>
  </button>
}

function FinanceHomePage({ onNavigate, onSelectPayment, currentUser }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-finance') !== 'true' } catch { return true } })
  const pending = useApiResource(() => workflowApi.financePending())
  const requests = useApiResource(() => workflowApi.requests({ page: 1, pageSize: 100 }))
  const payRows = apiItems(pending.data)
  const requestRows = apiItems(requests.data)
  const displayName = currentUser?.fullName || currentUser?.name || ''
  const firstName = displayName.split(' ')[0]
  const total = payRows.reduce((sum, item) => sum + Number(item.totalAmount ?? item.amount ?? 0), 0)
  const currency = payRows[0]?.currency || 'NGN'
  const totalFormatted = total ? new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(total) : ''
  const ready = payRows.slice(0, 3)
  const checks = requestRows.filter((item) => ['AwaitingReconciliation', 'Returned'].includes(item.status)).slice(0, 3)
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-finance', 'true') } catch { /* Dismiss the installation hint for this session. */ } }
  const open = (item, destination = 'pay-out') => { onSelectPayment?.(item); onNavigate('finance', destination) }
  return <>
    <PageTitle eyebrow="Finance" title={firstName ? `Good morning, ${firstName}` : 'Finance dashboard'} description={pending.error || requests.error || (pending.loading || requests.loading ? 'Loading your finance data…' : payRows.length ? `${payRows.length} payment requests are ready${totalFormatted ? `, ${totalFormatted} in total` : ''}.` : 'No payment requests are waiting for you.')} actions={<><Button onClick={() => onNavigate('finance', 'payments')} icon="➤">Go to payments</Button><Button variant="secondary" onClick={() => onNavigate('finance', 'make-request')} icon="＋">Make a request</Button></>} />
    {showInstall && <Surface className="employee-install-banner" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18, padding: '16px 20px', background: tokens.mintSoft, borderColor: tokens.mintSoft }}><span aria-hidden="true" style={{ width: 44, height: 44, flex: '0 0 auto', display: 'grid', placeItems: 'center', borderRadius: '50%', background: tokens.mint, fontSize: 24 }}>＋</span><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>Add 78 Requests to your home screen</b><p style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.6 }}>1. iPhone: tap Share, then “Add to Home Screen”<br/>2. Android: tap the menu, then “Install app”</p></div><Button variant="secondary" onClick={dismissInstall}>Got it</Button></Surface>}
    {!pending.error && !pending.loading && <div className="workspace-grid-four finance-metrics"><Metric label="To pay" value={payRows.length} note={totalFormatted} icon="◷"/></div>}
    <div className="workspace-grid-two finance-home-panels">
      <Surface className="finance-panel"><div className="finance-section-heading"><h2>Ready to pay</h2><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>See all</Button></div>{pending.error ? <p role="alert" className="finance-empty-state">{pending.error}</p> : pending.loading ? <p className="finance-empty-state">Loading from the API…</p> : ready.length ? <div className="finance-list">{ready.map((item) => <RequestRow key={item.id} item={item} onClick={(row) => open(row)} />)}</div> : <p className="finance-empty-state">No payments are ready yet.</p>}</Surface>
      <Surface className="finance-panel"><div className="finance-section-heading"><h2>Needs checking</h2></div>{requests.error ? <p role="alert" className="finance-empty-state">{requests.error}</p> : requests.loading ? <p className="finance-empty-state">Loading requests from the API…</p> : checks.length ? <div className="finance-list">{checks.map((item) => <RequestRow key={item.id} item={item} onClick={(row) => open(row, 'receipt-check')} />)}</div> : <p className="finance-empty-state">No receipts or returned requests need checking.</p>}</Surface>
      <Surface className="finance-own-panel"><div className="finance-section-heading"><h2>Your requests</h2><Button variant="secondary" onClick={() => onNavigate('finance', 'own-requests')}>See all</Button></div>{requests.loading ? <p className="finance-empty-state">Loading requests from the API…</p> : requests.error ? <p role="alert" className="finance-empty-state">{requests.error}</p> : requestRows.length ? requestRows.slice(0, 5).map((item) => <button type="button" key={item.id} className="finance-own-row" onClick={() => { onSelectPayment?.(item); onNavigate('finance', 'own-requests') }}><span><b>{requestTitle(item)}</b><small><i>{item.requestType || '—'}</i>{requestReference(item)} · {item.category?.name || item.category || ''}</small></span><span className="finance-row-status"><StatusPill>{item.status || '—'}</StatusPill></span><span className="finance-arrow">→</span></button>) : <p className="finance-empty-state">You have not submitted any requests yet.</p>}</Surface>
    </div>
  </>
}
export default FinanceHomePage
