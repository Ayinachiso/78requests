import { useMemo, useState } from 'react'
import { Button, ChoiceChip, PageTitle, SearchInput, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'

const states = ['All', 'Draft', 'InReview', 'AwaitingPayment', 'AwaitingReconciliation', 'Completed', 'Returned', 'Rejected', 'Cancelled']
function OwnRequestsPage({ onNavigate, onSelectRequest, currentUser }) {
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const result = useApiResource(() => workflowApi.requests({ requesterId: currentUser?.id, page: 1, pageSize: 100 }), [currentUser?.id])
  const requests = apiItems(result.data)
  const shown = useMemo(() => requests.filter((item) => filter === 'All' || item.status === filter).filter((item) => `${requestReference(item)} ${requestTitle(item)} ${item.requestType || ''} ${item.category?.name || item.category || ''}`.toLowerCase().includes(search.toLowerCase())), [requests, filter, search])
  const count = (status) => requests.filter((item) => status.includes(item.status)).length
  const cards = [['All requests', requests.length, 'All', '☷'], ['Pending', count(['Draft', 'InReview', 'AwaitingPayment']), 'InReview', '◷'], ['Needs you', count(['Returned']), 'Returned', '♧'], ['Approved', count(['AwaitingPayment', 'AwaitingReconciliation', 'Completed']), 'AwaitingPayment', '✓']]
  return <>
    <PageTitle title="Requests" description="Your requests and their latest API status." actions={<Button onClick={() => onNavigate('finance', 'make-request')} icon="＋">Make a request</Button>} />
    <div className="workspace-grid-four finance-metrics finance-page-metrics">{cards.map(([label, value, state, icon]) => <button key={label} type="button" className={`finance-count-card ${filter === state ? 'is-selected' : ''}`} onClick={() => setFilter(state)}><span className="finance-count-icon">{icon}</span><span>{label}</span><b>{value}</b></button>)}</div>
    <Surface className="finance-list-surface"><div className="finance-filter-row"><SearchInput value={search} onChange={setSearch} placeholder="Search your requests"/><div className="finance-chip-scroll">{states.map((item) => <ChoiceChip key={item} active={filter === item} onClick={() => setFilter(item)}>{requestStatus({ status: item })}</ChoiceChip>)}</div></div>
      {result.error && <p role="alert" className="finance-empty-state">{result.error}</p>}
      {result.loading && <p className="finance-empty-state">Loading requests from the API…</p>}
      {!result.loading && !result.error && shown.length > 0 && <div className="finance-list">{shown.map((item) => <button type="button" key={item.id} className="finance-payment-row" onClick={() => { onSelectRequest?.(item); onNavigate('finance', 'request-detail') }}><span className="finance-row-copy"><b>{requestTitle(item)}</b><span><i>{item.requestType || '—'}</i>{requestReference(item)} · {item.category?.name || item.category || ''} {requestMoney(item)}</span></span><span className="finance-row-status"><StatusPill>{requestStatus(item)}</StatusPill></span><span className="finance-arrow">→</span></button>)}</div>}
      {!result.loading && !result.error && shown.length === 0 && <p className="finance-empty-state">No requests match this filter.</p>}
    </Surface>
  </>
}
export default OwnRequestsPage
