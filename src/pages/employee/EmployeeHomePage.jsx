import { useEffect, useState } from 'react'
import { Button, Metric, PageTitle, Surface, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle, requestType } from '../../services/requestPresentation.js'

function EmployeeHomePage({ onNavigate, onSelectRequest, currentUser }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-employee') !== 'true' } catch { return true } })
  const [rows, setRows] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isApiConfigured()) { setRows([]); setLoading(false); return undefined }
    let active = true
    workflowApi.requests({ page: 1, pageSize: 5 }).then((result) => {
      if (active) { setRows(apiItems(result)); setTotalCount(result?.totalCount || 0); setError('') }
    }).catch((requestError) => { if (active) { setRows([]); setTotalCount(0); setError(requestError.message || 'Could not load your requests.') } }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [currentUser?.id])
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-employee', 'true') } catch { /* Session-only dismissal is fine. */ } }
  const name = currentUser?.fullName || currentUser?.name || currentUser?.email || ''
  const attention = rows.filter((row) => row.status === 'MoreInfoRequested').length
  const open = (request) => { onSelectRequest?.(request); onNavigate('employee', 'request-detail') }
  return <>
    <PageTitle eyebrow={[currentUser?.department, currentUser?.position].filter(Boolean).join(' · ')} title={name ? `Good morning, ${name.split(' ')[0]}` : 'Home'} description={attention ? `${attention} request${attention === 1 ? '' : 's'} need your attention.` : 'Your requests and their progress.'} actions={<Button onClick={() => onNavigate('employee', 'make-request')} icon="＋">Make a request</Button>} />
    {showInstall && <Surface className="employee-install-banner" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18, padding: '16px 20px', background: 'var(--mint-soft)', borderColor: 'var(--mint-soft)' }}><span aria-hidden="true" style={{ width: 44, height: 44, flex: '0 0 auto', display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'var(--mint)', fontSize: 24 }}>＋</span><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>Add 78 Requests to your home screen</b><p style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.6 }}>1. iPhone: tap Share, then “Add to Home Screen”<br />2. Android: tap the menu, then “Install app”</p></div><Button variant="secondary" onClick={dismissInstall}>Got it</Button></Surface>}
    <div className="workspace-grid-four" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12, marginBottom: 18 }}>
      <Metric label="Requests" value={totalCount} icon="▤" />
      <Metric label="In review" value={rows.filter((row) => row.status === 'InReview').length} icon="◷" />
      <Metric label="Approved" value={rows.filter((row) => row.status === 'Approved').length} icon="✓" />
      <Metric label="Needs you" value={attention} icon="♧" />
    </div>
    <Surface className="employee-recent-panel" style={{ padding: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}><h2 style={{ margin: 0, font: '700 18px Sora,sans-serif', letterSpacing: '-.03em' }}>Recent requests</h2><Button variant="secondary" onClick={() => onNavigate('employee', 'requests')}>See all</Button></div>
      {error && <p role="alert" style={{ color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
      {rows.map((request, index) => <button key={request.id} type="button" onClick={() => open(request)} style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 18px', alignItems: 'center', gap: 14, padding: '12px 10px', border: 0, borderTop: index ? '1px solid var(--line)' : 0, borderRadius: 12, background: 'transparent', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{requestTitle(request)}</b><span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 4, fontSize: 11, color: 'var(--muted)' }}><span className="employee-type-pill">{requestType(request)}</span>{requestReference(request)}{request.category ? ` · ${request.category}` : ''}{requestMoney(request) ? ` · ${requestMoney(request)}` : ''}</span></span><StatusPill>{requestStatus(request)}</StatusPill><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}
      {!loading && !rows.length && <div className="finance-empty-state">{error ? 'Request data could not be loaded.' : 'No requests yet.'}</div>}
      {loading && <div role="status" className="finance-empty-state">Loading requests…</div>}
    </Surface>
  </>
}
export default EmployeeHomePage
