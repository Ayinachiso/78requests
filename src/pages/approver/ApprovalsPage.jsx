import { useEffect, useMemo, useState } from 'react'
import { ChoiceChip, Metric, PageTitle, SearchInput, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle, requestType } from '../../services/requestPresentation.js'

const states = ['Waiting for you', 'Approved', 'Rejected', 'More info requested', 'All']
const types = ['All types', 'Procurement', 'General']
const statusQuery = { Approved: 'Approved', Rejected: 'Rejected', 'More info requested': 'MoreInfoRequested' }
function ApprovalsPage({ onNavigate, onSelectRequest, role = 'approver' }) {
  const [state, setState] = useState('Waiting for you')
  const [type, setType] = useState('All types')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isApiConfigured()) { setRows([]); setLoading(false); return undefined }
    let active = true
    setLoading(true)
    const fetchRows = state === 'Waiting for you'
      ? workflowApi.pendingApprovals().then(async (result) => Promise.all(apiItems(result).map(async (step) => {
        try { return { ...(await workflowApi.request(step.requestId)), ...step } } catch { return step }
      })))
      : workflowApi.requests({ page: 1, pageSize: 100, status: statusQuery[state], requestType: type === 'All types' ? undefined : type })
    Promise.resolve(fetchRows).then((result) => { if (active) { setRows(Array.isArray(result) ? result : apiItems(result)); setError('') } })
      .catch((requestError) => { if (active) { setRows([]); setError(requestError.message || 'Could not load approvals.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [state, type])
  const filtered = useMemo(() => rows.filter((row) => {
    const currentType = row.requestType || row.type
    return (type === 'All types' || currentType === type)
      && `${requestTitle(row)} ${requestReference(row)} ${row.requester || ''} ${requestType(row)}`.toLowerCase().includes(search.toLowerCase())
  }), [rows, search, type])
  const open = (row) => { onSelectRequest?.({ ...row, id: row.requestId || row.id }); onNavigate(role, 'review-request') }
  return <>
    <PageTitle title="Approvals" description="Requests that reach you in the approval chain." />
    <div className="workspace-grid-four" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12, marginBottom: 18 }}><Metric label="Waiting for you" value={state === 'Waiting for you' ? rows.length : '—'} icon="◷" /><Metric label="Requests visible" value={state === 'All' ? rows.length : '—'} icon="▤" /><Metric label="Approved" value={state === 'Approved' ? rows.length : '—'} icon="✓" /><Metric label="Returned or rejected" value={['Rejected', 'More info requested'].includes(state) ? rows.length : '—'} icon="×" /></div>
    <Surface style={{ padding: 12 }}>
      <div className="approver-queue-toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search by person or item" /><div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '3px 2px 8px' }}>{states.map((item) => <ChoiceChip key={item} active={state === item} onClick={() => setState(item)}>{item}</ChoiceChip>)}</div></div>
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '3px 2px 8px' }}>{types.map((item) => <ChoiceChip key={item} active={type === item} onClick={() => setType(item)}>{item}</ChoiceChip>)}</div>
      {error && <p role="alert" style={{ padding: 12, color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
      <div style={{ display: 'grid', gap: 2, marginTop: 5 }}>{filtered.map((row) => <button key={row.stepId || row.id} type="button" onClick={() => open(row)} style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 18px', alignItems: 'center', gap: 10, padding: '13px 10px', border: 0, borderRadius: 13, background: row.stepId ? 'var(--mint-soft)' : 'transparent', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 12, lineHeight: 1.4 }}>{requestTitle(row)}</b><span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 4, color: 'var(--muted)', fontSize: 10 }}><span className="employee-type-pill">{requestType(row)}</span>{requestReference(row)}{row.category ? ` · ${row.category}` : ''}{requestMoney(row) ? ` · ${requestMoney(row)}` : ''}</span></span><b style={{ fontSize: 10, whiteSpace: 'nowrap' }}>{row.position || requestStatus(row)}</b><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}
        {loading && <div role="status" className="finance-empty-state">Loading approvals…</div>}
        {!loading && !filtered.length && <div className="finance-empty-state">{error ? 'Approval data could not be loaded.' : 'No requests in this view yet.'}</div>}
      </div>
    </Surface>
  </>
}
export default ApprovalsPage
