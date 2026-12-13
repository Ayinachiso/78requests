import { useEffect, useMemo, useRef, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import AuditCategoryTag from '../../components/AuditCategoryTag.jsx'
import Avatar from '../../components/Avatar.jsx'
import SearchField from '../../components/SearchField.jsx'
import Button from '../../components/Button.jsx'
import Icon from '../../components/Icon.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { auditApi } from '../../services/auditApi.js'
import '../../styles/audit-log.css'
import '../../styles/audit-tags.css'

const emptyFilters = { groups: [], categories: [], action: '', from: '', to: '' }
const defaultGroups = ['Sign-ins', 'Requests', 'Access', 'Denied']

function AuditLogPage() {
  const [filters, setFilters] = useState(emptyFilters)
  const [query, setQuery] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterAnchorRef = useRef(null)
  const [apiEntries, setApiEntries] = useState([])
  const [groups, setGroups] = useState([])
  const [categories, setCategories] = useState([])
  const [actions, setActions] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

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
  }, [filters])

  const entries = useMemo(() => apiEntries.filter((entry) => `${entry.detail} ${entry.actor} ${entry.category} ${entry.requestCategory || ''}`.toLowerCase().includes(query.trim().toLowerCase())), [query, apiEntries])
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

  const groupOptions = useMemo(() => {
    const values = groups.map((group) => typeof group === 'string' ? group : group?.name || group?.group || group?.key).filter(Boolean)
    const options = values.length ? values : defaultGroups
    return options.map((value) => ({ value, label: groupLabel(value) }))
  }, [groups])

  const exportCsv = async () => {
    setExporting(true)
    try {
      const requestFilters = {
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
      const exportRows = exportEntries.filter((entry) => `${entry.detail} ${entry.actor} ${entry.category} ${entry.requestCategory || ''}`.toLowerCase().includes(search))
      const rows = [
        ['Date and time', 'Event', 'Person', 'Category', 'Action'],
        ...exportRows.map((entry) => [entry.time, entry.detail, entry.actor, humanize(entry.category), entry.action]),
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
      <PageHeader title="Audit log" description="A read-only record of sign-ins, decisions and access changes. Nobody can edit or delete it." />
      {error && <p role="alert" className="audit-log-error">{error}</p>}

      <section className="audit-log-tools" aria-label="Search and filter audit log">
        <SearchField value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the log" label="Search the audit log" />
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
          <time className="audit-log-time">{entry.time}</time>
          <div className="audit-log-event"><b>{entry.detail}</b><span><Avatar name={entry.actor.split(' · ')[0]} size={26} color="var(--status-lavender-bg)" />{entry.actor}</span></div>
          <AuditCategoryTag category={entry.category} />
        </article>)}
        {loading && <p role="status" className="audit-log-empty">Loading audit events…</p>}
        {!loading && !entries.length && <p className="audit-log-empty">{error ? 'Audit events could not be loaded.' : 'Nothing matches your search or filters.'}</p>}
        <div className="audit-log-footer">Showing {entries.length} of {totalCount} events <span>·</span> Log entries can’t be edited or deleted.</div>
      </Panel>
    </div>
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
    action,
    category: entry.category || 'Other',
    requestCategory: entry.requestCategory || '',
  }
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
