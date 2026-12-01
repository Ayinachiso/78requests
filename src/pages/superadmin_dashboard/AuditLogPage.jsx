import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import Avatar from '../../components/Avatar.jsx'
import SearchField from '../../components/SearchField.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { auditApi } from '../../services/auditApi.js'

function AuditLogPage() {
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [apiEntries, setApiEntries] = useState([])
  const [categories, setCategories] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    setLoading(true)
    // Load the dropdown choices and filtered audit entries from the same API source.
    Promise.all([auditApi.listCategories(), auditApi.list({ page: 1, pageSize: 100, category: filter === 'All' ? undefined : filter })])
      .then(([categoryResult, result]) => {
        if (!active) return
        setCategories(Array.isArray(categoryResult) ? categoryResult : categoryResult?.items || [])
        setApiEntries((result.items || []).map(mapAuditEntry))
        setTotalCount(result.totalCount || 0)
        setError('')
      })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load the audit log.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filter])

  const sourceEntries = apiEntries
  const entries = useMemo(() => sourceEntries.filter((entry) => `${entry.detail} ${entry.actor} ${entry.requestCategory || ''}`.toLowerCase().includes(query.toLowerCase())), [query, sourceEntries])

  return (
    <>
      <PageHeader title="Audit log" description="A read-only record of sign-ins, decisions, and access changes." />
      {error && <p role="alert" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
      <Panel style={{ padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <SearchField value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the log" label="Search the audit log" />
          <label style={{ display: 'grid', gap: 4, color: 'var(--muted)', fontSize: 11, fontWeight: 600 }}>
            Category
            <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter audit log by category" style={{ minHeight: 40, minWidth: 180, padding: '0 12px', border: '1px solid var(--line)', borderRadius: 12, background: 'var(--surface)', color: 'var(--text)' }}>
              <option value="All">All categories</option>
              {categories.map((item) => <option key={item} value={item}>{humanize(item)}</option>)}
            </select>
          </label>
        </div>
        {entries.map((entry) => <article key={entry.id || `${entry.time}-${entry.detail}`} className="dashboard-audit-row" style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, .55fr) minmax(240px, 1.6fr) minmax(180px, 1fr) auto', alignItems: 'center', gap: 14, padding: '14px 2px', borderTop: '1px solid var(--line-soft)' }}><time style={{ color: 'var(--muted)', fontSize: 11 }}>{entry.time}</time><div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.5 }}>{entry.detail}{entry.requestCategory && <small style={{ display: 'block', marginTop: 3, color: 'var(--muted)', fontWeight: 400 }}>Request category: {entry.requestCategory}</small>}</div><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 11 }}><Avatar name={entry.actor.split(' · ')[0]} size={30} color="var(--status-lavender-bg)" />{entry.actor}</div><StatusBadge>{humanize(entry.category)}</StatusBadge></article>)}
        {loading && <p role="status" style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>Loading audit events…</p>}
        {!loading && !entries.length && <p style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>{error ? 'Audit events could not be loaded.' : 'Nothing matches your search. Try another filter or phrase.'}</p>}
        <div style={{ padding: '12px 2px 0', borderTop: '1px solid var(--line-soft)', color: 'var(--muted)', fontSize: 11 }}>Showing {entries.length} of {totalCount} events · Log entries can’t be edited or deleted.</div>
      </Panel>
      <style>{`@media(max-width:760px){.dashboard-audit-row{grid-template-columns:1fr!important}}`}</style>
    </>
  )
}

function mapAuditEntry(entry) {
  const action = entry.action || 'System event'
  let details = ''
  try {
    const next = entry.newValues ? JSON.parse(entry.newValues) : null
    const previous = entry.oldValues ? JSON.parse(entry.oldValues) : null
    details = next?.reason || next?.Reason || next?.fullName || next?.FullName || next?.email || next?.Email || previous?.reason || ''
  } catch { /* Old/new values are audit data and may be absent or non-JSON text. */ }
  const entity = entry.entityType ? ` ${entry.entityType}` : ''
  const subject = details ? ` — ${details}` : entry.entityId ? ` · ${entry.entityId}` : ''
  return {
    id: entry.id,
    time: entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—',
    detail: `${humanize(action)}${entity}${subject}`,
    actor: entry.actorName || entry.actorEmail || 'System',
    tag: humanize(action),
    category: entry.category || 'Other',
    requestCategory: entry.requestCategory || '',
  }
}

function humanize(value) { return String(value).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ') }

export default AuditLogPage
