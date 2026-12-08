import { useMemo, useState } from 'react'
import { Button, ChoiceChip, PageTitle, SearchInput, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'

const filters = ['All', 'To pay', 'Waiting for receipt', 'To check', 'Refunds', 'Closed']
function PaymentsPage({ onNavigate, onSelectPayment }) {
  const [filter, setFilter] = useState('To pay')
  const [search, setSearch] = useState('')
  const pending = useApiResource(() => workflowApi.financePending())
  const other = useApiResource(() => workflowApi.requests({ page: 1, pageSize: 100 }))
  const payRows = apiItems(pending.data)
  const requestRows = apiItems(other.data)
  const rows = useMemo(() => {
    const normalized = [
      ...payRows.map((item) => ({ ...item, paymentTab: 'To pay' })),
      ...requestRows.filter((item) => !payRows.some((pendingItem) => pendingItem.id === item.id)).map((item) => ({ ...item, paymentTab: item.status === 'AwaitingReconciliation' ? 'Waiting for receipt' : item.status === 'RefundDue' ? 'Refunds' : item.status === 'Completed' ? 'Closed' : item.status === 'Returned' ? 'To check' : '' })),
    ]
    return normalized.filter((row) => filter === 'All' || row.paymentTab === filter).filter((row) => `${requestReference(row)} ${requestTitle(row)} ${row.requester?.fullName || row.requester?.name || ''} ${row.category?.name || row.category || ''}`.toLowerCase().includes(search.toLowerCase()))
  }, [payRows, requestRows, filter, search])
  const open = (row) => { onSelectPayment(row); onNavigate('finance', row.paymentTab === 'To pay' ? 'pay-out' : 'receipt-check') }
  const counts = [payRows.length, requestRows.filter((row) => row.status === 'AwaitingReconciliation').length, requestRows.filter((row) => row.status === 'Returned').length]
  const error = pending.error || other.error
  return <>
    <PageTitle title="Payments" description="Review payment work returned by the API." actions={<Button onClick={() => onNavigate('finance', 'make-request')} icon="＋">Make a request</Button>} />
    <div className="workspace-grid-four finance-metrics finance-page-metrics">{[['To pay', counts[0], '◷'], ['Waiting for receipt', counts[1], '➤'], ['To check', counts[2], '▤']].map(([label, value, icon]) => <button key={label} type="button" className={`finance-count-card ${filter === label ? 'is-selected' : ''}`} onClick={() => setFilter(label)}><span className="finance-count-icon">{icon}</span><span>{label}</span><b>{value}</b></button>)}</div>
    <Surface className="finance-list-surface">
      <div className="finance-filter-row"><SearchInput value={search} onChange={setSearch} placeholder="Search by person or item"/><div className="finance-chip-scroll">{filters.map((value) => <ChoiceChip key={value} active={filter === value} onClick={() => setFilter(value)}>{value}</ChoiceChip>)}</div></div>
      {error && <p role="alert" className="finance-empty-state">{error}</p>}
      {(pending.loading || other.loading) && <p className="finance-empty-state">Loading payment data from the API…</p>}
      {!pending.loading && !other.loading && rows.length > 0 && <div className="finance-list finance-payment-list">{rows.map((row) => <button type="button" key={row.id} className="finance-payment-row" onClick={() => open(row)}><span className="finance-row-copy"><b>{requestTitle(row)}</b><span><i>{row.requestType || '—'}</i>{requestReference(row)} · {row.poNumber ? `${row.poNumber} · ${row.vendorName || 'Vendor'}` : row.category?.name || row.category || ''} {requestMoney(row)}</span></span><span className="finance-row-status"><StatusPill>{row.paymentTab || requestStatus(row)}</StatusPill></span><span className="finance-arrow" aria-hidden="true">→</span></button>)}</div>}
      {!pending.loading && !other.loading && !error && rows.length === 0 && <p className="finance-empty-state">No payment requests are available for this filter.</p>}
    </Surface>
  </>
}
export default PaymentsPage
