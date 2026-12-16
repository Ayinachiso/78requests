import { useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import Icon from '../../components/Icon.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { categoryName, financeStatuses, formatMoney, isTodayInLagos, refundDueAmount, successfulPaymentRecords } from './financeDashboardUtils.js'
import FinanceFilterMenu from './FinanceFilterMenu.jsx'
import FinanceRequestRow from './FinanceRequestRow.jsx'
import '../../styles/finance-dashboard.css'

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

function FinanceSummary({ items }) {
  return <section className="finance-summary-grid" aria-label="Finance summary">
    {items.map((item) => <button type="button" className="finance-summary-card" key={item.label} onClick={item.onClick} disabled={!item.onClick} aria-label={`${item.label}: ${item.value}${item.note ? `, ${item.note}` : ''}`}>
      <span className="finance-summary-icon"><Icon name={item.icon} size={20} /></span>
      <span className="finance-summary-label">{item.label}</span>
      <strong>{item.value}</strong>
      {item.note && <small>{item.note}</small>}
      {item.onClick && <span className="finance-summary-arrow" aria-hidden="true">→</span>}
    </button>)}
  </section>
}

function FinanceHomePage({ onNavigate, onSelectPayment, currentUser, refreshKey = 0, readOnly = false }) {
  const [selectedCategories, setSelectedCategories] = useState(() => new Set())
  const pending = useApiResource(() => workflowApi.financePending(), [refreshKey])
  const financeRequests = useApiResource(() => workflowApi.financeLedger({ pageSize: 100 }), [refreshKey])
  const payRows = apiItems(pending.data)
  const financeRows = apiItems(financeRequests.data)
  const displayName = currentUser?.fullName || currentUser?.name || ''
  const namePart = displayName.trim().split(/\s+/)[0]
  const firstName = namePart?.toLocaleUpperCase() === 'HOD' ? 'HOD' : namePart
  const roleName = typeof currentUser?.role === 'string' ? currentUser.role : currentUser?.role?.name
  const roleContext = [currentUser?.department?.name || currentUser?.department || 'Finance', roleName || 'Finance access'].filter(Boolean).join(' · ')
  const payableRows = payRows.filter((item) => !item.onHold)
  const heldPayRows = payRows.filter((item) => item.onHold)
  const payTotal = payableRows.reduce((sum, item) => sum + Number(item.totalAmount ?? item.amount ?? 0), 0)
  const currency = payRows[0]?.currency || financeRows[0]?.currency || 'NGN'
  const paidToday = successfulPaymentRecords(financeRows).filter((payment) => isTodayInLagos(payment.completedAt || payment.initiatedAt || payment.createdAt))
  const paidTodayTotal = paidToday.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const receiptRows = financeRows.filter((item) => financeStatuses.toCheck.includes(item.status))
  const waitingReceiptRows = financeRows.filter((item) => financeStatuses.waitingReceipt.includes(item.status))
  const refundRows = financeRows.filter((item) => financeStatuses.refunds.includes(item.status))
  const refundTotal = refundRows.reduce((sum, item) => sum + refundDueAmount(item), 0)
  const categories = [...new Set(payRows.map(categoryName).filter(Boolean))].map((value) => ({ value, label: value }))
  const visibleReady = [...payableRows, ...heldPayRows].filter((item) => !selectedCategories.size || selectedCategories.has(categoryName(item))).slice(0, 4)
  const checks = receiptRows.slice(0, 4)
  const visibleRefunds = refundRows.slice(0, 4)
  const visibleWaitingReceipts = waitingReceiptRows.slice(0, 4)
  const open = (item, destination) => { onSelectPayment?.(item); onNavigate('finance', destination) }
  const toggleCategory = (value) => setSelectedCategories((current) => {
    const next = new Set(current)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    return next
  })
  const loading = pending.loading
  const error = pending.error

  return <div className="finance-home-screen">
    <PageTitle eyebrow={roleContext} title={firstName ? `${greeting()}, ${firstName}` : 'Finance dashboard'} description={error || (loading ? 'Loading your finance data…' : `${payableRows.length} ${payableRows.length === 1 ? 'payment is' : 'payments are'} ready, ${formatMoney(payTotal, currency)} available${heldPayRows.length ? ` · ${heldPayRows.length} on hold` : ''}.`)} actions={readOnly ? <div className="finance-home-actions"><Button variant="secondary" onClick={() => onNavigate('finance', 'breakdown')}>View breakdown</Button><Button onClick={() => onNavigate('finance', 'payments')} icon="➤">Go to payments</Button></div> : <Button onClick={() => onNavigate('finance', 'payments')} icon="➤">Go to payments</Button>} />

    <FinanceSummary items={[
      { label: 'Ready to pay', value: payableRows.length, note: `${formatMoney(payTotal, currency)} approved${heldPayRows.length ? ` · ${heldPayRows.length} on hold` : ''}`, icon: 'clock', onClick: () => onNavigate('finance', 'payments') },
      { label: 'Paid today', value: paidToday.length, note: formatMoney(paidTodayTotal, currency), icon: 'check', onClick: () => onNavigate('finance', 'breakdown') },
      { label: 'Receipts to check', value: receiptRows.length, note: 'Submitted by requesters', icon: 'requests', onClick: () => onNavigate('finance', 'payments') },
      { label: 'Refunds to confirm', value: refundRows.length, note: formatMoney(refundTotal, currency), icon: 'bell', onClick: () => onNavigate('finance', 'payments') },
    ]} />

    {financeRequests.error && <p role="status" className="finance-ledger-warning finance-home-data-note">Some payment history could not be loaded. The remaining dashboard sections are still available.</p>}
    <div className="finance-home-panels finance-home-work-panels">
      <Surface className="finance-panel finance-work-panel">
        <div className="finance-section-heading"><div><h2>Approved and ready to pay</h2><p className="finance-task-description">Review the approved amount before recording each payment. Approved top-ups appear here with their original request reference when available.</p></div><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>See all payments</Button></div>
        <div className="finance-dashboard-toolbar"><FinanceFilterMenu options={categories} selected={selectedCategories} onToggle={toggleCategory} onClear={() => setSelectedCategories(new Set())} />{!readOnly && currentUser?.permissions?.includes('submit_request') && <Button onClick={() => onNavigate('finance', 'make-request')} icon="＋">Make a request</Button>}</div>
        {heldPayRows.length > 0 && <p className="finance-hold-note">Requests on hold by Compliance are shown here in grey and can’t be opened or paid until the hold is lifted.</p>}
        {error && <p role="alert" className="finance-empty-state">{error}</p>}
        {loading && <p role="status" className="finance-empty-state">Loading payment data…</p>}
        {!loading && !error && visibleReady.length > 0 && <div className="finance-dashboard-list">{visibleReady.map((item) => <FinanceRequestRow key={item.id || item.requestId} item={item} statusLabel="Ready to pay" onClick={(row) => open(row, 'pay-out')} />)}</div>}
        {!loading && !error && visibleReady.length === 0 && <p className="finance-empty-state">{selectedCategories.size ? 'No ready payments match these categories.' : 'When a request is approved, it will appear here with the amount Finance can pay.'}</p>}
      </Surface>
      <Surface className="finance-panel finance-work-panel">
        <div className="finance-section-heading"><div><h2>Receipts to check</h2><p className="finance-task-description">Open a submitted receipt to compare it with the payment and record the outcome.</p></div><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>See payments</Button></div>
        {financeRequests.loading && <p role="status" className="finance-empty-state">Loading finance work…</p>}
        {!financeRequests.loading && !financeRequests.error && checks.length > 0 && <div className="finance-dashboard-list">{checks.map((item) => <FinanceRequestRow key={item.id || item.requestId} item={item} statusLabel="Receipt submitted" context="Ready to reconcile" onClick={(row) => open(row, 'receipt-check')} />)}</div>}
        {!financeRequests.loading && !financeRequests.error && checks.length === 0 && <p className="finance-empty-state">No receipts are waiting for review.</p>}
      </Surface>
      <Surface className="finance-panel finance-work-panel finance-refunds-panel">
        <div className="finance-section-heading"><div><h2>Refunds to confirm</h2><p className="finance-task-description">Check that returned money reached the bank account before confirming it. A request on Compliance hold stays unavailable.</p></div><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>See refunds</Button></div>
        {financeRequests.loading && <p role="status" className="finance-empty-state">Loading refunds…</p>}
        {!financeRequests.loading && !financeRequests.error && visibleRefunds.length > 0 && <div className="finance-dashboard-list">{visibleRefunds.map((item) => <FinanceRequestRow key={item.id || item.requestId} item={item} statusLabel="Refund to confirm" context="Check bank statement" onClick={(row) => open(row, 'receipt-check')} />)}</div>}
        {!financeRequests.loading && !financeRequests.error && visibleRefunds.length === 0 && <p className="finance-empty-state">No refunds are waiting for confirmation.</p>}
      </Surface>
      <Surface className="finance-panel finance-work-panel finance-waiting-panel">
        <div className="finance-section-heading"><div><h2>Waiting for a receipt</h2><p className="finance-task-description">The requester has been paid and needs to send proof of what they spent.</p></div><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>Track payments</Button></div>
        {financeRequests.loading && <p role="status" className="finance-empty-state">Loading receipt status…</p>}
        {!financeRequests.loading && !financeRequests.error && visibleWaitingReceipts.length > 0 && <div className="finance-dashboard-list">{visibleWaitingReceipts.map((item) => <FinanceRequestRow key={item.id || item.requestId} item={item} statusLabel="Waiting for receipt" context="Requester action pending" onClick={(row) => open(row, 'receipt-check')} />)}</div>}
        {!financeRequests.loading && !financeRequests.error && visibleWaitingReceipts.length === 0 && <p className="finance-empty-state">No requests are waiting for a receipt.</p>}
      </Surface>
    </div>
  </div>
}

export default FinanceHomePage
