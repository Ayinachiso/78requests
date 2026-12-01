import { useEffect, useMemo, useState } from 'react'
import { Button, ChoiceChip, PageTitle, SearchInput, StatusPill, Surface, Metric } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle, requestType } from '../../services/requestPresentation.js'

const states = ['All', 'Submitted', 'In Review', 'More Info Requested', 'Approved', 'Rejected', 'Awaiting Payment', 'Awaiting Reconciliation', 'Paid', 'Completed', 'Cancelled']
const types = ['All types', 'Procurement', 'General']
function EmployeeRequestsPage({ onNavigate, onSelectRequest }) {
  const [search, setSearch] = useState('')
  const [state, setState] = useState('All')
  const [type, setType] = useState('All types')
  const [rows, setRows] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isApiConfigured()) { setRows([]); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    workflowApi.requests({ page: 1, pageSize: 100, status: state === 'All' ? undefined : state.replaceAll(' ', '') === 'InReview' ? 'InReview' : state.replaceAll(' ', '') === 'MoreInfoRequested' ? 'MoreInfoRequested' : state.replaceAll(' ', '') === 'AwaitingPayment' ? 'AwaitingPayment' : state.replaceAll(' ', '') === 'AwaitingReconciliation' ? 'AwaitingReconciliation' : state, requestType: type === 'All types' ? undefined : type })
      .then((result) => { if (active) { setRows(apiItems(result)); setTotalCount(result?.totalCount || 0); setError('') } })
      .catch((requestError) => { if (active) { setRows([]); setTotalCount(0); setError(requestError.message || 'Could not load requests.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [state, type])

  const visible = useMemo(() => rows.filter((row) => `${requestTitle(row)} ${requestReference(row)} ${requestType(row)} ${row.category || ''}`.toLowerCase().includes(search.toLowerCase())), [rows, search])
  const open = (row) => { onSelectRequest?.(row); onNavigate('employee', 'request-detail') }
  return <>
    <PageTitle title="Requests" description="Everything you’ve asked for, and where it is now." actions={<Button onClick={() => onNavigate('employee', 'make-request')} icon="＋">Make a request</Button>} />
    <div className="workspace-grid-four employee-request-metrics" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12, marginBottom: 18 }}>
      <Metric label="Requests" value={totalCount} icon="▤" />
      <Metric label="In review" value={rows.filter((row) => row.status === 'InReview').length} icon="◷" />
      <Metric label="Approved" value={rows.filter((row) => row.status === 'Approved').length} icon="✓" />
      <Metric label="Needs your attention" value={rows.filter((row) => row.status === 'MoreInfoRequested').length} icon="♧" />
    </div>
    <Surface style={{ padding: 12 }}>
      <div className="employee-request-toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search your requests" /><div className="employee-state-filters">{states.map((item) => <ChoiceChip key={item} active={state === item} onClick={() => setState(item)}>{item}</ChoiceChip>)}</div></div>
      <div className="employee-type-filters">{types.map((item) => <ChoiceChip key={item} active={type === item} onClick={() => setType(item)}>{item}</ChoiceChip>)}</div>
      {error && <p role="alert" style={{ padding: 12, color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
      <div style={{ marginTop: 12 }}>{visible.map((row, index) => <button key={row.id} type="button" onClick={() => open(row)} style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 20px', alignItems: 'center', gap: 12, padding: '12px 10px', border: 0, borderTop: index ? '1px solid var(--line)' : 0, borderRadius: 12, background: 'transparent', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{requestTitle(row)}</b><span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 4, fontSize: 11, color: 'var(--muted)' }}><span className="employee-type-pill">{requestType(row)}</span>{requestReference(row)}{row.category ? ` · ${row.category}` : ''}{requestMoney(row) ? ` · ${requestMoney(row)}` : ''}</span></span><StatusPill>{requestStatus(row)}</StatusPill><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}
        {!loading && !visible.length && <div style={{ padding: 35, textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>{error ? 'Requests are unavailable right now.' : 'No requests yet.'}</div>}
        {loading && <div role="status" style={{ padding: 35, textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>Loading requests…</div>}
      </div>
      <p style={{ margin: '12px 0 0', color: 'var(--muted)', fontSize: 11 }}>Showing {visible.length} of {totalCount} requests</p>
    </Surface>
  </>
}
export default EmployeeRequestsPage
