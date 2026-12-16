import { useMemo, useState } from 'react'
import { PageTitle, SearchInput, Surface } from '../../components/ProcurementUI.jsx'
import Icon from '../../components/Icon.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import FinanceFilterMenu from './FinanceFilterMenu.jsx'
import FinanceRequestRow from './FinanceRequestRow.jsx'
import { financeStatuses, formatMoney, isTodayInLagos, paymentRows, refundDueAmount, requestRowSearchText, successfulPaymentRecords } from './financeDashboardUtils.js'
import '../../styles/finance-dashboard.css'

const filterOptions = [
  { value: 'To pay', label: 'To pay' },
  { value: 'Waiting for receipt', label: 'Waiting for receipt' },
  { value: 'To check', label: 'To check' },
  { value: 'Refunds', label: 'Refunds' },
  { value: 'Paid', label: 'Paid' },
]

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

function PaymentsPage({ onNavigate, onSelectPayment, refreshKey = 0, readOnly = false }) {
  const [search, setSearch] = useState('')
  const [selectedFilters, setSelectedFilters] = useState(() => new Set())
  const pending = useApiResource(() => workflowApi.financePending(), [refreshKey])
  const allPayments = useApiResource(() => workflowApi.financeLedger({ pageSize: 100 }), [refreshKey])
  const pendingRows = apiItems(pending.data)
  const requestRows = apiItems(allPayments.data)
  const rows = useMemo(() => paymentRows(pendingRows, requestRows), [pendingRows, requestRows])
  const visibleRows = useMemo(() => rows.filter((row) => !selectedFilters.size || selectedFilters.has(row.paymentTab))
    .filter((row) => requestRowSearchText(row).includes(search.trim().toLocaleLowerCase())), [rows, selectedFilters, search])
  const currency = pendingRows[0]?.currency || requestRows[0]?.currency || 'NGN'
  const payableRows = pendingRows.filter((row) => !row.onHold)
  const heldRows = pendingRows.filter((row) => row.onHold)
  const toPayTotal = payableRows.reduce((sum, row) => sum + Number(row.totalAmount ?? row.amount ?? 0), 0)
  const receiptRows = requestRows.filter((row) => financeStatuses.toCheck.includes(row.status))
  const refundRows = requestRows.filter((row) => financeStatuses.refunds.includes(row.status))
  const refundTotal = refundRows.reduce((sum, row) => sum + refundDueAmount(row), 0)
  const paidToday = successfulPaymentRecords(requestRows).filter((payment) => isTodayInLagos(payment.completedAt || payment.initiatedAt || payment.createdAt))
  const paidTodayTotal = paidToday.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const error = pending.error
  const loading = pending.loading
  const open = (row) => { onSelectPayment?.(row); onNavigate('finance', row.paymentTab === 'To pay' ? 'pay-out' : 'receipt-check') }
  const toggle = (value) => setSelectedFilters((current) => {
    const next = new Set(current)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    return next
  })

  return <div className="finance-ledger-screen">
    <PageTitle title="Payments" description={readOnly ? 'Review payment, receipt, refund and reconciliation details.' : 'Pay approved requests, then check receipts and refunds.'} />
    <FinanceSummary items={[
      { label: 'To pay', value: payableRows.length, note: `${formatMoney(toPayTotal, currency)} available${heldRows.length ? ` · ${heldRows.length} on hold` : ''}`, icon: 'clock' },
      { label: 'Paid today', value: paidToday.length, note: formatMoney(paidTodayTotal, currency), icon: 'check' },
      { label: 'To check', value: receiptRows.length, note: 'Receipts', icon: 'requests' },
      { label: 'Refunds due', value: refundRows.length, note: formatMoney(refundTotal, currency), icon: 'bell' },
    ]} />
    <Surface className="finance-list-surface finance-ledger-surface">
      <div className="finance-ledger-controls"><SearchInput value={search} onChange={setSearch} placeholder="Search by person or item" /><FinanceFilterMenu options={filterOptions} selected={selectedFilters} onToggle={toggle} onClear={() => setSelectedFilters(new Set())} /></div>
      {error && <p role="alert" className="finance-empty-state">{error}</p>}
      {loading && <p role="status" className="finance-empty-state">Loading payment data…</p>}
      {!loading && !error && allPayments.error && <p role="alert" className="finance-ledger-warning">Payment history is unavailable from the API right now. Requests awaiting payment are still listed below. {allPayments.error}</p>}
      {!loading && !error && heldRows.length > 0 && <p className="finance-hold-note">{heldRows.length} request{heldRows.length === 1 ? ' is' : 's are'} on hold by Compliance and can’t be opened or paid until lifted.</p>}
      {!loading && !error && visibleRows.length > 0 && <div className="finance-dashboard-list finance-payments-list">{visibleRows.map((row) => <FinanceRequestRow key={row.id || row.requestId} item={row} statusLabel={row._isPendingPayment ? 'Ready to pay' : undefined} onClick={open} />)}</div>}
      {!loading && !error && visibleRows.length === 0 && <p className="finance-empty-state">{rows.length ? 'No payments match these filters.' : 'No payment requests are available yet.'}</p>}
    </Surface>
  </div>
}

export default PaymentsPage
