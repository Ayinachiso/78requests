import { useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { dateTime } from '../../services/requestPresentation.js'
import { notificationPage } from '../../services/notificationNavigation.js'

export default function UpdatesPage({ role, onNavigate, onSelectRequest, onSelectPayment }) {
  const resource = useApiResource(() => workflowApi.notifications({ page: 1, pageSize: 100 }), [role])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rows = apiItems(resource.data)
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
    const page = notificationPage(role, item)
    onNavigate(role, page)
  }
  return <><PageTitle title="Updates" description="Notifications from your account." actions={<Button variant="secondary" disabled={busy || rows.length === 0} onClick={markAll}>{busy ? 'Updating…' : 'Mark all read'}</Button>} />
    <Surface style={{ padding: '4px 14px' }}>
      {resource.loading && <p className="finance-empty-state">Loading notifications from the API…</p>}
      {(resource.error || error) && <p role="alert" className="finance-empty-state">{error || resource.error}</p>}
      {!resource.loading && !resource.error && rows.length === 0 && <p className="finance-empty-state">No notifications yet.</p>}
      {rows.map((item, index) => <button key={item.id} type="button" onClick={() => open(item)} style={{ width: '100%', display: 'grid', gridTemplateColumns: '10px minmax(0,1fr) 20px', alignItems: 'center', gap: 12, padding: '15px 5px', border: 0, borderTop: index ? '1px solid var(--line)' : 0, background: 'transparent', color: 'var(--ink)', textAlign: 'left', cursor: 'pointer' }}><span aria-label={item.isRead ? 'Read' : 'Unread'} style={{ width: 8, height: 8, borderRadius: '50%', background: item.isRead ? 'transparent' : 'var(--ink)', border: item.isRead ? '1px solid var(--line)' : 0 }} /><span><b style={{ display: 'block', fontSize: 13, fontWeight: item.isRead ? 450 : 650, lineHeight: 1.4 }}>{item.title || item.message}</b>{item.title && item.message && <span style={{ display: 'block', marginTop: 3, color: 'var(--muted)', fontSize: 12 }}>{item.message}</span>}<time style={{ display: 'block', marginTop: 3, color: 'var(--muted)', fontSize: 11 }}>{dateTime(item.createdAt)}</time></span><span aria-hidden="true" style={{ color: 'var(--muted)' }}>→</span></button>)}
    </Surface>
  </>
}
