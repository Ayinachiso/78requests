import { useEffect, useMemo, useRef, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import AuditCategoryTag from '../../components/AuditCategoryTag.jsx'
import Avatar from '../../components/Avatar.jsx'
import SearchField from '../../components/SearchField.jsx'
import Button from '../../components/Button.jsx'
import Icon from '../../components/Icon.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { auditApi } from '../../services/auditApi.js'
import '../../styles/audit-log.css'
import '../../styles/audit-tags.css'

const emptyFilters = { groups: [], categories: [], action: '', from: '', to: '' }
const defaultGroups = ['Sign-ins', 'Requests', 'Access', 'Denied']

function AuditLogPage({ currentUser, scope = 'personal', onNavigate }) {
  const [filters, setFilters] = useState(emptyFilters)
  const [query, setQuery] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterAnchorRef = useRef(null)
  const [apiEntries, setApiEntries] = useState([])
  const [detailsById, setDetailsById] = useState({})
  const [detailErrors, setDetailErrors] = useState({})
  const [detailLoadingId, setDetailLoadingId] = useState('')
  const [groups, setGroups] = useState([])
  const [categories, setCategories] = useState([])
  const [actions, setActions] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const canSeeOrganisationActivity = currentUser?.permissions?.includes('view_audit_logs')
    || currentUser?.permissions?.includes('full_audit')
  const effectiveScope = canSeeOrganisationActivity ? 'all' : 'personal'

  useEffect(() => {
    if (!filterOpen) return undefined
    const closeOnOutsidePointer = (event) => {
      if (!filterAnchorRef.current?.contains(event.target)) setFilterOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setFilterOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [filterOpen])

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    Promise.all([auditApi.listGroups(), auditApi.listCategories(), auditApi.listActions()])
      .then(([groupResult, categoryResult, actionResult]) => {
        if (!active) return
        setGroups(Array.isArray(groupResult) ? groupResult : groupResult?.items || [])
        setCategories(Array.isArray(categoryResult) ? categoryResult : categoryResult?.items || [])
        setActions(Array.isArray(actionResult) ? actionResult : actionResult?.items || [])
      })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load the audit filters.') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    setLoading(true)
    auditApi.list({
      page: 1,
      pageSize: 100,
      search: query.trim() || undefined,
      group: filters.groups.length ? filters.groups : undefined,
      category: filters.categories.length ? filters.categories : undefined,
      action: filters.action || undefined,
      from: filters.from || undefined,
      to: filters.to ? `${filters.to}T23:59:59.999Z` : undefined,
    })
      .then((result) => {
        if (!active) return
        setApiEntries((result.items || []).map(mapAuditEntry))
        setTotalCount(result.totalCount || 0)
        setError('')
      })
      .catch((requestError) => { if (active) { setApiEntries([]); setTotalCount(0); setError(requestError.message || 'Could not load the audit log.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filters, query])

  const entries = useMemo(() => {
    return apiEntries.filter((entry) => `${entry.detail} ${entry.summary} ${entry.subject} ${entry.actor} ${entry.category} ${entry.requestCategory || ''} ${entry.referenceNo || ''} ${entry.requestId || ''} ${entry.entityId || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  }, [query, apiEntries])
  const activeFilterCount = filters.groups.length + filters.categories.length + Number(Boolean(filters.action)) + Number(Boolean(filters.from || filters.to))

  const setFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }))
  const toggleGroup = (group) => setFilters((current) => ({
    ...current,
    groups: current.groups.includes(group)
      ? current.groups.filter((item) => item !== group)
      : [...current.groups, group],
  }))
  const toggleCategory = (category) => setFilters((current) => ({
    ...current,
    categories: current.categories.includes(category)
      ? current.categories.filter((item) => item !== category)
      : [...current.categories, category],
  }))
  const clearFilters = () => setFilters({ ...emptyFilters, groups: [], categories: [] })

  const loadEntryDetails = async (entry) => {
    if (!entry?.id || detailsById[entry.id] || String(detailLoadingId) === String(entry.id)) return
    setDetailLoadingId(String(entry.id))
    setDetailErrors((current) => ({ ...current, [entry.id]: '' }))
    try {
      const detail = await auditApi.detail(entry.id)
      setDetailsById((current) => ({ ...current, [entry.id]: mapAuditEntry({ ...entry, ...detail }) }))
    } catch (requestError) {
      setDetailErrors((current) => ({ ...current, [entry.id]: requestError.message || 'Event details could not be loaded.' }))
    } finally {
      setDetailLoadingId('')
    }
  }

  const groupOptions = useMemo(() => {
    const values = groups.map((group) => typeof group === 'string' ? group : group?.name || group?.group || group?.key).filter(Boolean)
    const options = values.length ? values : defaultGroups
    return options.map((value) => ({ value, label: groupLabel(value) }))
  }, [groups])

  const exportCsv = async () => {
    setExporting(true)
    try {
      const requestFilters = {
        search: query.trim() || undefined,
        group: filters.groups.length ? filters.groups : undefined,
        category: filters.categories.length ? filters.categories : undefined,
        action: filters.action || undefined,
        from: filters.from || undefined,
        to: filters.to ? `${filters.to}T23:59:59.999Z` : undefined,
      }
      let exportEntries = [...apiEntries]
      for (let page = 2; exportEntries.length < totalCount; page += 1) {
        const result = await auditApi.list({ ...requestFilters, page, pageSize: 100 })
        const next = (result.items || []).map(mapAuditEntry)
        if (!next.length) break
        exportEntries = exportEntries.concat(next)
      }
      const search = query.trim().toLowerCase()
      const exportRows = exportEntries.filter((entry) => `${entry.detail} ${entry.summary} ${entry.subject} ${entry.actor} ${entry.category} ${entry.requestCategory || ''} ${entry.referenceNo || ''} ${entry.requestId || ''} ${entry.entityId || ''}`.toLowerCase().includes(search))
      const rows = [
        ['Date and time', 'Event', 'Person', 'Official email', 'Subject', 'Request reference', 'Category', 'Record type', 'Record ID', 'Reason', 'Changes', 'IP address'],
        ...exportRows.map((entry) => [entry.time, entry.summary || entry.detail, entry.actor, entry.actorEmail, entry.subject, entry.referenceNo, humanize(entry.category), entry.entityType, entry.entityId, entry.reason, entry.changes.map((change) => `${change.field}: ${change.before} → ${change.after}`).join('; '), entry.ipAddress]),
      ]
      const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
      const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'audit-log.csv'
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (requestError) {
      setError(requestError.message || 'Could not export the audit log.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="audit-log-page">
      <FeedbackToast message={error} type="error" onClose={() => setError('')} />
      <FeedbackToast message={loading ? 'Loading audit events…' : ''} type="loading" onClose={() => {}} />
      <PageHeader title="Audit log" description={`${effectiveScope === 'all' ? 'Organisation activity visible to your access level.' : 'Your own sign-ins, decisions and access changes.'} This record is read-only.`} />

      <section className="audit-log-tools" aria-label="Search and filter audit log">
        <SearchField value={query} onChange={(event) => setQuery(event.target.value)} placeholder={effectiveScope === 'all' ? 'Search people, requests or actions' : 'Search your actions'} label="Search the audit log" />
        <div className="audit-log-filter-anchor" ref={filterAnchorRef}>
          <Button variant="secondary" className="audit-log-tool-button" aria-expanded={filterOpen} aria-haspopup="true" aria-controls="audit-log-filter-menu" onClick={() => setFilterOpen((open) => !open)}><Icon name="filter" size={17} />Filter{activeFilterCount > 0 && <span className="audit-log-filter-count">{activeFilterCount}</span>}</Button>
          {filterOpen && <div id="audit-log-filter-menu" className="audit-log-filter-menu" role="group" aria-label="Filter audit events">
            <div className="audit-log-filter-options">
              <label className={`audit-log-filter-option ${activeFilterCount === 0 ? 'is-selected' : ''}`}>
                <input type="checkbox" checked={activeFilterCount === 0} onChange={clearFilters} />
                <span>All</span>
              </label>
              {groupOptions.map((group) => <label key={group.value} className={`audit-log-filter-option ${filters.groups.includes(group.value) ? 'is-selected' : ''}`}>
                <input type="checkbox" checked={filters.groups.includes(group.value)} onChange={() => toggleGroup(group.value)} />
                <span>{group.label}</span>
              </label>)}
            </div>
            <details className="audit-log-more-filters">
              <summary>More filters</summary>
              <div className="audit-log-filter-fields">
                <label className="audit-log-field">Action
                  <select value={filters.action} onChange={(event) => setFilter('action', event.target.value)}>
                    <option value="">All actions</option>
                    {actions.map((action) => <option key={action} value={action}>{humanize(action)}</option>)}
                  </select>
                </label>
                <label className="audit-log-field">From (UTC)
                  <input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} />
                </label>
                <label className="audit-log-field">Through (UTC)
                  <input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => setFilter('to', event.target.value)} />
                </label>
                <fieldset className="audit-log-categories">
                  <legend>Tags <span>Select more than one</span></legend>
                  <div className="audit-log-category-options">
                    {categories.map((category) => <label key={category} className="audit-log-category-option"><input type="checkbox" checked={filters.categories.includes(category)} onChange={() => toggleCategory(category)} />{humanize(category)}</label>)}
                  </div>
                </fieldset>
              </div>
            </details>
            <div className="audit-log-filter-menu-footer">
              <span>{activeFilterCount ? `${activeFilterCount} selected` : 'No filters applied'}</span>
              <button type="button" className="audit-log-clear" onClick={clearFilters} disabled={activeFilterCount === 0}>Clear all</button>
            </div>
          </div>}
        </div>
        <Button variant="secondary" className="audit-log-tool-button" onClick={exportCsv} disabled={!entries.length || loading || exporting}><Icon name="upload" size={16} />{exporting ? 'Exporting…' : 'Export'}</Button>
      </section>

      <Panel className="audit-log-results">
        {entries.map((entry) => <article key={entry.id || `${entry.time}-${entry.detail}`} className="audit-log-row">
          <time className="audit-log-time" dateTime={entry.createdAt || undefined}>{entry.time}</time>
          <div className="audit-log-event"><b>{entry.detail}</b><span><Avatar name={entry.actor} size={26} color="var(--status-lavender-bg)" />{entry.actor}</span>{entry.actorEmail && <small>{entry.actorEmail}</small>}{entry.reason && <small>{entry.reason}</small>}</div>
          <AuditCategoryTag category={entry.category} />
          <details className="audit-log-event-details" onToggle={(event) => { if (event.currentTarget.open) loadEntryDetails(entry) }}>
            <summary>View event details</summary>
            {String(detailLoadingId) === String(entry.id) && <p role="status">Loading the event detail…</p>}
            {detailErrors[entry.id] && <p role="alert">{detailErrors[entry.id]}</p>}
            {(() => {
              const details = detailsById[entry.id] || entry
              return <div className="audit-log-detail-grid">
              {details.entityType && <div><b>Record type</b><span>{details.entityType}</span></div>}
              {details.entityId && <div><b>Record ID</b><span>{details.entityId}</span></div>}
              {details.subject && <div><b>About</b><span>{details.subject}</span></div>}
              {details.referenceNo && <div><b>Request</b><span>{details.referenceNo}{details.requestTitle ? ` · ${details.requestTitle}` : ''}</span></div>}
              {details.requestCategory && <div><b>Request category</b><span>{details.requestCategory}</span></div>}
              {details.ipAddress && <div><b>IP address</b><span>{details.ipAddress}</span></div>}
              {details.reason && <div className="audit-log-detail-wide"><b>Reason</b><span>{details.reason}</span></div>}
              {details.changes.map((change) => <div className="audit-log-detail-wide" key={change.field}><b>{humanize(change.field)}</b><span><del>{change.before}</del><i aria-hidden="true">→</i><strong>{change.after}</strong></span></div>)}
              {!details.entityType && !details.entityId && !details.requestCategory && !details.ipAddress && !details.reason && !details.changes.length && !details.subject && !details.referenceNo && <p>Additional event details were not provided by the API.</p>}
            </div>
            })()}
          </details>
        </article>)}
        {!loading && !entries.length && <p className="audit-log-empty">{error ? 'Audit events could not be loaded.' : 'Nothing matches your search or filters.'}</p>}
        <div className="audit-log-footer">Showing {entries.length} of {totalCount} events <span>·</span> Log entries can’t be edited or deleted.</div>
      </Panel>
    </div>
  )
}

function mapAuditEntry(entry) {
  const action = entry.action || 'System event'
  const next = parseAuditValues(entry.newValues)
  const previous = parseAuditValues(entry.oldValues)
  const reason = next?.reason || next?.Reason || previous?.reason || previous?.Reason || entry.reason || ''
  const fields = new Set([...Object.keys(previous || {}), ...Object.keys(next || {})])
  const legacyChanges = [...fields].filter((field) => JSON.stringify(previous?.[field]) !== JSON.stringify(next?.[field])).map((field) => ({
    field,
    before: auditValue(previous?.[field]),
    after: auditValue(next?.[field]),
  }))
  const changes = Array.isArray(entry.changes) && entry.changes.length
    ? entry.changes.map((change) => ({ field: change.field || change.name || 'Changed', before: auditValue(change.from), after: auditValue(change.to) }))
    : legacyChanges
  const entity = entry.entityType ? ` · ${humanize(entry.entityType)}` : ''
  const detail = entry.summary || `${entry.actionLabel || humanize(action)}${entity}`
  return {
    id: entry.id,
    createdAt: entry.createdAt || '',
    time: entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—',
    detail,
    summary: entry.summary || '',
    subject: entry.subject || '',
    referenceNo: entry.referenceNo || '',
    requestTitle: entry.requestTitle || '',
    actor: entry.actorName || entry.actorEmail || 'System',
    actorEmail: entry.actorEmail || '',
    action,
    category: entry.category || 'Other',
    requestCategory: entry.requestCategory || '',
    entityType: entry.entityType || '',
    entityId: entry.entityId || '',
    requestId: entry.requestId || entry.request?.id || entry.request?.requestId || '',
    reason,
    changes,
    ipAddress: entry.ipAddress || '',
  }
}

function parseAuditValues(value) {
  if (!value) return null
  if (typeof value === 'object') return value
  try { return JSON.parse(value) } catch { return { detail: String(value) } }
}

function auditValue(value) {
  if (value === undefined || value === null || value === '') return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function csvCell(value) {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function humanize(value) { return String(value).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ') }

function groupLabel(value) {
  const normalized = String(value).replace(/[^a-z\d]/gi, '').toLowerCase()
  if (normalized === 'signin' || normalized === 'signins' || normalized === 'authentication') return 'Sign-ins'
  if (normalized === 'request' || normalized === 'requests') return 'Requests'
  if (normalized === 'denied' || normalized === 'denial') return 'Denied'
  if (normalized === 'access' || normalized === 'users' || normalized === 'roles' || normalized === 'permissions') return 'Access'
  return humanize(value)
}

export default AuditLogPage
