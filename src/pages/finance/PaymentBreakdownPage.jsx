import { useMemo, useState } from 'react'
import { ChoiceChip, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import Avatar from '../../components/Avatar.jsx'
import Icon from '../../components/Icon.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { amountValue, categoryName, currencyOf, departmentName, financeStatuses, formatMoney, refundDueAmount, requesterName, requestReference, requestTitle, successfulPaymentRecords } from './financeDashboardUtils.js'
import '../../styles/finance-dashboard.css'

const tabs = ['By person', 'By category', 'All payments']
const approvedStatuses = ['Approved', 'AwaitingPayment', 'AwaitingReconciliation', 'ReceiptSubmitted', 'RefundDue', 'AwaitingDelivery', 'Completed']

function accountFor(row) {
  return row?.paidTo?.accountNumber || row?.paidTo?.accountNo || row?.paymentDestination?.accountNumber || row?.accountNumber || row?.requester?.accountNumber || ''
}

function BreakdownMetric({ label, count, note, icon }) {
  return <Surface className="finance-breakdown-stat">
    <span className="finance-summary-icon"><Icon name={icon} size={20} /></span>
    <span className="finance-summary-label">{label}</span>
    <strong>{count}</strong>
    <small>{note}</small>
  </Surface>
}

function PaymentBreakdownPage({ onNavigate, onSelectPayment }) {
  const [view, setView] = useState('By person')
  const requestResult = useApiResource(() => workflowApi.financeRequests({ page: 1, pageSize: 100 }))
  const pendingResult = useApiResource(() => workflowApi.financePending())
  const rows = apiItems(requestResult.data)
  const pendingRows = apiItems(pendingResult.data)
  const currency = currencyOf([...rows, ...pendingRows])
  const paidFromApi = successfulPaymentRecords(rows)
  const paidRecords = paidFromApi.length ? paidFromApi : rows.filter((row) => financeStatuses.paid.includes(row.status)).map((row) => ({ ...row, request: row, amount: amountValue(row) }))
  const paidTotal = paidRecords.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const approvedRows = rows.filter((row) => approvedStatuses.includes(row.status))
  const approvedTotal = approvedRows.reduce((sum, row) => sum + amountValue(row), 0)
  const pendingTotal = pendingRows.reduce((sum, row) => sum + amountValue(row), 0)
  const refundRows = rows.filter((row) => financeStatuses.refunds.includes(row.status))
  const refundTotal = refundRows.reduce((sum, row) => sum + refundDueAmount(row), 0)

  const grouped = useMemo(() => {
    const map = new Map()
    paidRecords.forEach((payment) => {
      const request = payment.request || payment
      const key = view === 'By category' ? categoryName(request) : requesterName(request)
      if (!key) return
      const current = map.get(key) || { key, amount: 0, count: 0, department: departmentName(request), account: accountFor(request), requester: requesterName(request) }
      current.amount += Number(payment.amount || 0)
      current.count += 1
      current.department ||= departmentName(request)
      current.account ||= accountFor(request)
      current.requester ||= requesterName(request)
      map.set(key, current)
    })
    return [...map.values()].sort((a, b) => b.amount - a.amount)
  }, [paidRecords, view])
  const recordsForList = paidRecords.map((payment, index) => ({ payment, request: payment.request || payment, key: payment.id || `${requestReference(payment.request || payment)}-${index}` }))
  const error = requestResult.error || pendingResult.error
  const loading = requestResult.loading || pendingResult.loading
  const open = (request) => { onSelectPayment?.(request); onNavigate('finance', 'pay-out') }

  return <div className="finance-breakdown-screen">
    <PageTitle title="Breakdown" description="Every approved payment, and where the money went." />
    <section className="finance-breakdown-summary" aria-label="Payment breakdown summary">
      <BreakdownMetric label="Approved" count={approvedRows.length} note={`${formatMoney(approvedTotal, currency)} · requests`} icon="list" />
      <BreakdownMetric label="Paid out" count={paidRecords.length} note={`${formatMoney(paidTotal, currency)} · payments`} icon="send" />
      <BreakdownMetric label="Still to pay" count={pendingRows.length} note={`${formatMoney(pendingTotal, currency)} · waiting`} icon="clock" />
      <BreakdownMetric label="Returned" count={refundRows.length} note={`${formatMoney(refundTotal, currency)} still due`} icon="bell" />
    </section>
    <Surface className="finance-breakdown-panel">
      <div className="finance-breakdown-tabs" aria-label="Breakdown view">{tabs.map((tab) => <ChoiceChip key={tab} active={view === tab} onClick={() => setView(tab)}>{tab}</ChoiceChip>)}</div>
      {error && <p role="alert" className="finance-empty-state">{error}</p>}
      {loading && <p role="status" className="finance-empty-state">Loading finance data…</p>}
      {!loading && !error && view === 'All payments' && recordsForList.length > 0 && <div className="finance-all-payments-list">{recordsForList.map(({ payment, request, key }) => <button type="button" className="finance-breakdown-payment" key={key} onClick={() => open(request)}>
        <span className="finance-breakdown-avatar"><Avatar name={requesterName(request)} size={38} color="var(--mint-soft)" /></span>
        <span><b>{requestTitle(request)}</b><small>{requesterName(request)} · {categoryName(request)} · {payment.reference || requestReference(request)}</small></span>
        <strong>{formatMoney(payment.amount, payment.currency || currency)}</strong>
        <span aria-hidden="true" className="finance-dashboard-row-arrow">→</span>
      </button>)}</div>}
      {!loading && !error && view !== 'All payments' && grouped.length > 0 && <div className="finance-breakdown-groups">{grouped.map((entry) => <article className="finance-breakdown-group" key={entry.key}>
        {view === 'By person' ? <span className="finance-breakdown-avatar"><Avatar name={entry.key} size={40} color="var(--mint-soft)" /></span> : <span className="finance-breakdown-category-icon"><Icon name="requests" size={18} /></span>}
        <div className="finance-breakdown-copy"><b>{entry.key}</b><span>{view === 'By person' ? [entry.department, `${entry.count} ${entry.count === 1 ? 'payment' : 'payments'}`, entry.account && `account ${entry.account}`].filter(Boolean).join(' · ') : `${entry.count} ${entry.count === 1 ? 'payment' : 'payments'}`}</span><i className="finance-breakdown-bar"><span style={{ width: paidTotal ? `${Math.max(2, Math.min(100, entry.amount / paidTotal * 100))}%` : '0%' }} /></i></div>
        <strong>{formatMoney(entry.amount, currency)}</strong>
      </article>)}</div>}
      {!loading && !error && paidRecords.length === 0 && <p className="finance-empty-state">No recorded payments are available for this breakdown yet.</p>}
      {!loading && !error && view !== 'All payments' && paidRecords.length > 0 && grouped.length === 0 && <p className="finance-empty-state">The finance data does not include a person or category for these payments.</p>}
    </Surface>
  </div>
}

export default PaymentBreakdownPage
