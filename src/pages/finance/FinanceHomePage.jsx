import { useMemo, useState } from 'react'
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
    {items.map((item) => <div className="finance-summary-card" key={item.label}>
      <span className="finance-summary-icon"><Icon name={item.icon} size={20} /></span>
      <span className="finance-summary-label">{item.label}</span>
      <strong>{item.value}</strong>
      {item.note && <small>{item.note}</small>}
    </div>)}
  </section>
}

function FinanceHomePage({ onNavigate, onSelectPayment, currentUser }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-finance') !== 'true' } catch { return true } })
  const [selectedCategories, setSelectedCategories] = useState(() => new Set())
  const pending = useApiResource(() => workflowApi.financePending())
  const financeRequests = useApiResource(() => workflowApi.financeRequests({ page: 1, pageSize: 100 }))
  const payRows = apiItems(pending.data)
  const financeRows = apiItems(financeRequests.data)
  const displayName = currentUser?.fullName || currentUser?.name || ''
  const firstName = displayName.split(' ')[0]
  const roleContext = [currentUser?.department?.name || currentUser?.department || 'Finance', currentUser?.position?.name || currentUser?.position || 'Finance Officer'].filter(Boolean).join(' · ')
  const payTotal = payRows.reduce((sum, item) => sum + Number(item.totalAmount ?? item.amount ?? 0), 0)
  const currency = payRows[0]?.currency || financeRows[0]?.currency || 'NGN'
  const paidToday = successfulPaymentRecords(financeRows).filter((payment) => isTodayInLagos(payment.completedAt || payment.initiatedAt || payment.createdAt))
  const paidTodayTotal = paidToday.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const receiptRows = financeRows.filter((item) => financeStatuses.toCheck.includes(item.status))
  const refundRows = financeRows.filter((item) => financeStatuses.refunds.includes(item.status))
  const refundTotal = refundRows.reduce((sum, item) => sum + refundDueAmount(item), 0)
  const categories = [...new Set(payRows.map(categoryName).filter(Boolean))].map((value) => ({ value, label: value }))
  const visibleReady = useMemo(() => payRows.filter((item) => !selectedCategories.size || selectedCategories.has(categoryName(item))).slice(0, 4), [payRows, selectedCategories])
  const checks = financeRows.filter((item) => [...financeStatuses.waitingReceipt, ...financeStatuses.toCheck, ...financeStatuses.refunds].includes(item.status)).slice(0, 4)
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-finance', 'true') } catch { /* The banner stays dismissed for this view. */ } }
  const open = (item, destination) => { onSelectPayment?.(item); onNavigate('finance', destination) }
  const toggleCategory = (value) => setSelectedCategories((current) => { const next = new Set(current); next.has(value) ? next.delete(value) : next.add(value); return next })
  const loading = pending.loading || financeRequests.loading
  const error = pending.error || financeRequests.error

  return <div className="finance-home-screen">
    <PageTitle eyebrow={roleContext} title={firstName ? `${greeting()}, ${firstName}` : 'Finance dashboard'} description={error || (loading ? 'Loading your finance data…' : `${payRows.length} ${payRows.length === 1 ? 'payment is' : 'payments are'} ready, ${formatMoney(payTotal, currency)} in total.`)} actions={<Button onClick={() => onNavigate('finance', 'payments')} icon="➤">Go to payments</Button>} />

    {showInstall && <Surface className="employee-install-banner finance-install-banner"><span className="finance-install-icon" aria-hidden="true"><Icon name="plus" size={23} /></span><div className="finance-install-copy"><b>Add 78 Requests to your home screen</b><p>1. iPhone: tap Share, then “Add to Home Screen”<br/>2. Android: tap the menu, then “Install app”</p></div><Button variant="secondary" onClick={dismissInstall}>Got it</Button></Surface>}

    <FinanceSummary items={[
      { label: 'To pay', value: payRows.length, note: formatMoney(payTotal, currency), icon: 'clock' },
      { label: 'Paid today', value: paidToday.length, note: formatMoney(paidTodayTotal, currency), icon: 'check' },
      { label: 'To check', value: receiptRows.length, note: 'Receipts', icon: 'requests' },
      { label: 'Refunds due', value: refundRows.length, note: formatMoney(refundTotal, currency), icon: 'bell' },
    ]} />

    <div className="finance-home-panels finance-home-work-panels">
      <Surface className="finance-panel finance-work-panel">
        <div className="finance-section-heading"><h2>Ready to pay</h2><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>See all</Button></div>
        <div className="finance-dashboard-toolbar"><FinanceFilterMenu options={categories} selected={selectedCategories} onToggle={toggleCategory} onClear={() => setSelectedCategories(new Set())} /><Button onClick={() => onNavigate('finance', 'make-request')} icon="＋">Make a request</Button></div>
        {error && <p role="alert" className="finance-empty-state">{error}</p>}
        {loading && <p role="status" className="finance-empty-state">Loading payment data…</p>}
        {!loading && !error && visibleReady.length > 0 && <div className="finance-dashboard-list">{visibleReady.map((item) => <FinanceRequestRow key={item.id || item.requestId} item={item} statusLabel="Ready to pay" onClick={(row) => open(row, 'pay-out')} />)}</div>}
        {!loading && !error && visibleReady.length === 0 && <p className="finance-empty-state">{selectedCategories.size ? 'No ready payments match these categories.' : 'No payments are ready yet.'}</p>}
      </Surface>
      <Surface className="finance-panel finance-work-panel">
        <div className="finance-section-heading"><h2>Needs checking</h2><Button variant="secondary" onClick={() => onNavigate('finance', 'payments')}>See all</Button></div>
        {financeRequests.error && <p role="alert" className="finance-empty-state">{financeRequests.error}</p>}
        {financeRequests.loading && <p role="status" className="finance-empty-state">Loading finance work…</p>}
        {!financeRequests.loading && !financeRequests.error && checks.length > 0 && <div className="finance-dashboard-list">{checks.map((item) => <FinanceRequestRow key={item.id || item.requestId} item={item} statusLabel={item.status === 'RefundDue' ? 'Refund due' : 'Check receipt'} context={item.status === 'AwaitingReconciliation' ? 'Waiting for receipt' : ''} onClick={(row) => open(row, 'receipt-check')} />)}</div>}
        {!financeRequests.loading && !financeRequests.error && checks.length === 0 && <p className="finance-empty-state">No receipts or refunds need checking.</p>}
      </Surface>
    </div>
  </div>
}

export default FinanceHomePage
