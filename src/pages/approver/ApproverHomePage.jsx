import { useEffect, useState } from 'react'
import { PageTitle, Metric, Surface, Button, StatusPill } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle, requestType } from '../../services/requestPresentation.js'

function ApproverHomePage({ onNavigate, onSelectRequest, currentUser }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-approver') !== 'true' } catch { return true } })
  const [waiting, setWaiting] = useState([])
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isApiConfigured()) { setWaiting([]); setRecent([]); setLoading(false); return undefined }
    let active = true
    Promise.all([workflowApi.pendingApprovals(), workflowApi.requests({ status: 'Approved', page: 1, pageSize: 3 })]).then(async ([pending, approved]) => {
      const entries = await Promise.all(apiItems(pending).map(async (step) => {
        try { return { ...(await workflowApi.request(step.requestId)), ...step } } catch { return step }
      }))
      if (active) { setWaiting(entries); setRecent(apiItems(approved)); setError('') }
    }).catch((requestError) => { if (active) { setWaiting([]); setRecent([]); setError(requestError.message || 'Could not load dashboard information.') } }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [currentUser?.id])
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-approver', 'true') } catch { /* Keep this dismissal for the current session. */ } }
  const name = currentUser?.fullName || currentUser?.name || currentUser?.email || ''
  const open = (row) => { onSelectRequest?.({ ...row, id: row.requestId || row.id }); onNavigate('approver', 'review-request') }
  return <>
    <PageTitle eyebrow={[currentUser?.department, currentUser?.position].filter(Boolean).join(' · ')} title={name ? `Good morning, ${name.split(' ')[0]}` : 'Approver'} description={waiting.length ? `${waiting.length} request${waiting.length === 1 ? ' is' : 's are'} waiting for your decision.` : 'Requests assigned to you will appear here.'} actions={<><Button onClick={() => onNavigate('approver', 'approvals')} icon="▤">See pending requests</Button><Button variant="secondary" onClick={() => onNavigate('approver', 'make-request')} icon="＋">Make a request</Button></>} style={{ marginBottom: 20, padding: '28px 26px 22px', borderRadius: '0 0 26px 26px', background: 'var(--surface)', boxShadow: '0 14px 34px rgba(28,38,35,.07)' }} />
    {showInstall && <Surface className="employee-install-banner" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18, padding: '16px 20px', background: 'var(--mint-soft)', borderColor: 'var(--mint-soft)' }}><span aria-hidden="true" style={{ width: 44, height: 44, flex: '0 0 auto', display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'var(--mint)', fontSize: 24 }}>＋</span><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>Add 78 Requests to your home screen</b><p style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.6 }}>1. iPhone: tap Share, then “Add to Home Screen”<br />2. Android: tap the menu, then “Install app”</p></div><Button variant="secondary" onClick={dismissInstall}>Got it</Button></Surface>}
    {error && <p role="alert" style={{ color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
    <div className="workspace-grid-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12, marginBottom: 18 }}><Metric label="Waiting for you" value={loading ? '—' : waiting.length} icon="◷"/><Metric label="Approved requests" value={loading ? '—' : recent.length} icon="✓"/></div>
    <div className="workspace-grid-two approver-home-panels" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
      <Surface style={{ padding: 18 }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}><h2 style={{ margin: 0, font: '700 18px Sora,sans-serif', letterSpacing: '-.03em' }}>Waiting for you</h2><Button variant="secondary" onClick={() => onNavigate('approver', 'approvals')}>See all</Button></div><div style={{ display: 'grid', gap: 2 }}>{waiting.map((item) => <button key={item.stepId || item.id} type="button" onClick={() => open(item)} style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 16px', alignItems: 'center', gap: 9, padding: '11px 10px', border: 0, borderRadius: 13, background: 'var(--mint-soft)', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 12, lineHeight: 1.35 }}>{requestTitle(item)}</b><span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 3, color: 'var(--muted)', fontSize: 10 }}><span className="employee-type-pill">{requestType(item)}</span>{requestReference(item)}{item.requester ? ` · ${item.requester}` : ''}{requestMoney(item) ? ` · ${requestMoney(item)}` : ''}</span></span><b style={{ fontSize: 10, whiteSpace: 'nowrap' }}>{item.position || ''}</b><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}</div>{!loading&&!waiting.length&&<div className="finance-empty-state">No requests are waiting for your decision.</div>}</Surface>
      <Surface style={{ padding: 18 }}><h2 style={{ margin: '0 0 10px', font: '700 18px Sora,sans-serif', letterSpacing: '-.03em' }}>Approved requests</h2>{recent.map((item, index) => <button key={item.id} type="button" onClick={() => open(item)} style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 16px', alignItems: 'center', gap: 9, padding: '11px 8px', border: 0, borderTop: index ? '1px solid var(--line)' : 0, borderRadius: 12, background: 'transparent', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span><b style={{ display: 'block', fontSize: 12 }}>{requestTitle(item)}</b><span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, color: 'var(--muted)', fontSize: 10 }}><span className="employee-type-pill">{requestType(item)}</span>{requestReference(item)}{item.requester ? ` · ${item.requester}` : ''}{requestMoney(item) ? ` · ${requestMoney(item)}` : ''}</span></span><StatusPill>{requestStatus(item)}</StatusPill><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}{!loading&&!recent.length&&<div className="finance-empty-state">No approved requests are available.</div>}</Surface>
    </div>
  </>
}
export default ApproverHomePage
