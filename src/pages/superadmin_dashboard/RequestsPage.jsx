import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import MetricCard from '../../components/MetricCard.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import FilterChip from '../../components/FilterChip.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'

const filters = ['All', 'Submitted', 'InReview', 'MoreInfoRequested', 'Rejected', 'Approved', 'AwaitingPayment', 'Paid', 'AwaitingReconciliation', 'Completed', 'Cancelled']
const labels = { InReview: 'In review', MoreInfoRequested: 'More info requested', AwaitingPayment: 'Awaiting payment', AwaitingReconciliation: 'Awaiting reconciliation' }
function RequestsPage() {
  const [filter, setFilter] = useState('All')
  const [requests, setRequests] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isApiConfigured()) { setLoading(false); return undefined }
    let active = true
    workflowApi.requests({ page: 1, pageSize: 100 }).then((result) => { if (active) { setRequests(apiItems(result)); setTotalCount(result?.totalCount || 0); setError('') } })
      .catch((requestError) => { if (active) { setRequests([]); setTotalCount(0); setError(requestError.message || 'Could not load requests.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const list = useMemo(() => requests.filter((request) => filter === 'All' || request.status === filter), [requests, filter])
  const count = (status) => requests.filter((request) => request.status === status).length
  return <>
    <PageHeader title="Requests" description="Track procurement requests, approval progress, and payments." />
    {error && <p role="alert" style={{ marginBottom: 12, color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
    <div style={{ ...styles.gridFour, marginBottom: 16 }}><MetricCard label="In review" value={count('InReview')} icon="clock" tint="var(--status-warn-bg)" onClick={() => setFilter('InReview')} /><MetricCard label="Awaiting payment" value={count('AwaitingPayment')} icon="requests" tint="var(--status-info-bg)" onClick={() => setFilter('AwaitingPayment')} /><MetricCard label="Awaiting reconciliation" value={count('AwaitingReconciliation')} icon="activity" tint="var(--status-lavender-bg)" onClick={() => setFilter('AwaitingReconciliation')} /><MetricCard label="Completed" value={count('Completed')} icon="check" tint="var(--status-ok-bg)" onClick={() => setFilter('Completed')} /></div>
    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 12 }}>{filters.map((item) => <FilterChip key={item} selected={filter === item} onClick={() => setFilter(item)}>{labels[item] || item}</FilterChip>)}</div>
    <Panel style={{ padding: '4px 16px' }}>
      <div className="dashboard-table-scroll"><table style={styles.table}><thead><tr><th style={styles.th}>Request</th><th className="dashboard-hide-mobile" style={styles.th}>Requester</th><th style={styles.th}>Amount</th><th style={styles.th}>Status</th><th className="dashboard-hide-mobile" style={styles.th}>Date</th></tr></thead><tbody>{list.map((request) => <tr key={request.id}><td style={styles.td}><b style={{ display: 'block', fontSize: 12 }}>{requestTitle(request)}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{requestReference(request)} · {request.category || request.requestType}</span></td><td className="dashboard-hide-mobile" style={styles.td}>{request.requester}</td><td style={{ ...styles.td, whiteSpace: 'nowrap', fontWeight: 650 }}>{requestMoney(request)}</td><td style={styles.td}><StatusBadge>{requestStatus(request)}</StatusBadge></td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{request.createdAt ? new Date(request.createdAt).toLocaleString() : ''}</td></tr>)}</tbody></table></div>
      {loading && <p role="status" style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>Loading requests…</p>}
      {!loading && !list.length && <p style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>{error ? 'Requests could not be loaded.' : 'No requests in this view yet.'}</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '13px 10px', color: 'var(--muted)', fontSize: 11 }}><span>Showing {list.length} of {totalCount} requests</span></div>
    </Panel>
  </>
}
export default RequestsPage
