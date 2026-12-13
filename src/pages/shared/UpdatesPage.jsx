import { useMemo, useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import Icon from '../../components/Icon.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { dateTime } from '../../services/requestPresentation.js'
import { notificationPage } from '../../services/notificationNavigation.js'
import FinanceFilterMenu from '../finance/FinanceFilterMenu.jsx'
import '../../styles/finance-dashboard.css'

const updateFilters = [{ value: 'Unread', label: 'Unread' }, { value: 'Read', label: 'Read' }]

export default function UpdatesPage({ role, onNavigate, onSelectRequest, onSelectPayment }) {
  const resource = useApiResource(() => workflowApi.notifications({ page: 1, pageSize: 100 }), [role])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedFilters, setSelectedFilters] = useState(() => new Set())
  const allRows = apiItems(resource.data)
  const rows = useMemo(() => allRows.filter((item) => !selectedFilters.size || selectedFilters.has(item.isRead ? 'Read' : 'Unread')), [allRows, selectedFilters])
  const markAll = async () => {
    setBusy(true); setError('')
    try { await workflowApi.markAllNotificationsRead(); resource.reload(); window.dispatchEvent(new Event('78requests:notifications-updated')) }
    catch (requestError) { setError(requestError.message || 'Notifications could not be marked as read.') }
    finally { setBusy(false) }
  }
  const open = async (item) => {
    if (!item.isRead && item.id) {
      try { await workflowApi.markNotificationRead(item.id); resource.reload(); window.dispatchEvent(new Event('78requests:notifications-updated')) }
      catch (requestError) { setError(requestError.message || 'This notification could not be marked as read.') }
    }
    if (item.requestId) onSelectRequest?.({ id: item.requestId, requestId: item.requestId })
    if (role === 'finance' && item.requestId) onSelectPayment?.({ id: item.requestId, requestId: item.requestId, referenceNo: item.referenceNo, title: item.requestTitle })
    onNavigate(role, notificationPage(role, item))
  }
  const finance = role === 'finance'

  return <div className={finance ? 'finance-updates-screen' : ''}>
    <PageTitle title="Updates" description={finance ? 'What has happened to your requests.' : 'Notifications from your account.'} actions={<Button variant="secondary" disabled={busy || allRows.length === 0} onClick={markAll}>{busy ? 'Updating…' : 'Mark all read'}</Button>} />
    <Surface className={finance ? 'finance-updates-surface' : ''}>
      {finance && <div className="finance-updates-toolbar"><FinanceFilterMenu options={updateFilters} selected={selectedFilters} onToggle={(value) => setSelectedFilters((current) => { const next = new Set(current); next.has(value) ? next.delete(value) : next.add(value); return next })} onClear={() => setSelectedFilters(new Set())} /></div>}
      {resource.loading && <p role="status" className="finance-empty-state">Loading updates…</p>}
      {(resource.error || error) && <p role="alert" className="finance-empty-state">{error || resource.error}</p>}
      {!resource.loading && !resource.error && rows.length === 0 && <p className="finance-empty-state">{allRows.length ? 'No updates match these filters.' : 'No updates yet.'}</p>}
      <div className="finance-updates-list">{rows.map((item) => <button key={item.id} type="button" onClick={() => open(item)} className={`finance-update-item ${item.isRead ? 'is-read' : 'is-unread'}`}>
        <span className="finance-update-dot" aria-label={item.isRead ? 'Read update' : 'Unread update'} />
        <span className="finance-update-copy"><b>{item.title || item.message || 'Request update'}</b>{item.title && item.message && <span>{item.message}</span>}<small><time>{dateTime(item.createdAt)}</time>{item.actionLabel && <><span aria-hidden="true">·</span><span>{item.actionLabel}</span></>}</small></span>
        <Icon name="arrow" size={18} />
      </button>)}</div>
    </Surface>
  </div>
}
