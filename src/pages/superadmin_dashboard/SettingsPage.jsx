import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'

function SettingsPage({ scope = 'superadmin' }) {
  const [settings, setSettings] = useState([])
  const [invitation, setInvitation] = useState(null)
  const [reasonByKey, setReasonByKey] = useState({})
  const [loading, setLoading] = useState(isApiConfigured())
  const [busyKey, setBusyKey] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [handover, setHandover] = useState(null)
  const [activePeople, setActivePeople] = useState([])
  const [handoverTarget, setHandoverTarget] = useState('')
  const [handoverReason, setHandoverReason] = useState('')

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    Promise.allSettled([managementApi.listSettings(), managementApi.getInvitationSettings(), managementApi.getHandover(), managementApi.listUsers({ status: 'Active', page: 1, pageSize: 100 })])
      .then(([settingsResult, invitesResult, handoverResult, peopleResult]) => {
        if (!active) return
        if (settingsResult.status === 'fulfilled') setSettings(settingsResult.value || [])
        else setError(settingsResult.reason?.message || 'Could not load settings.')
        if (invitesResult.status === 'fulfilled') setInvitation(invitesResult.value)
        else setError((current) => current || invitesResult.reason?.message || 'Could not load invitation settings.')
        if (handoverResult.status === 'fulfilled') setHandover(handoverResult.value)
        else setError((current) => current || handoverResult.reason?.message || 'Could not load Super Admin handover.')
        if (peopleResult.status === 'fulfilled') setActivePeople(peopleResult.value?.items || [])
        else setError((current) => current || peopleResult.reason?.message || 'Could not load active users.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function saveSetting(setting) {
    const reason = reasonByKey[setting.key]?.reason?.trim()
    const value = reasonByKey[setting.key]?.value ?? setting.value
    if (!reason || reason.length < 3) { setError('Enter a reason of at least 3 characters for the audit log.'); return }
    setBusyKey(setting.key); setError(''); setNotice('')
    try {
      const updated = await managementApi.updateSetting(setting.key, { value: String(value), reason })
      setSettings((current) => current.map((item) => item.key === setting.key ? updated : item))
      setReasonByKey((current) => ({ ...current, [setting.key]: { value: updated.value, reason: '' } }))
      setNotice(`${setting.key} updated and recorded in the audit log.`)
    } catch (requestError) { setError(requestError.message || 'Could not update this setting.') }
    finally { setBusyKey('') }
  }

  async function saveInvitationSettings(event) {
    event.preventDefault()
    setBusyKey('invitations'); setError(''); setNotice('')
    try {
      const updated = await managementApi.updateInvitationSettings({ expiryHours: Number(invitation.expiryHours), reminderDays: Number(invitation.reminderDays) })
      setInvitation(updated)
      setNotice('Invitation settings updated.')
    } catch (requestError) { setError(requestError.message || 'Could not update invitation settings.') }
    finally { setBusyKey('') }
  }

  async function startHandover(event) {
    event.preventDefault(); setBusyKey('handover'); setError(''); setNotice('')
    try {
      setHandover(await managementApi.startHandover({ toUserId: handoverTarget, reason: handoverReason.trim() }))
      setNotice('Handover request sent to an Admin for approval.')
      setHandoverReason('')
    } catch (requestError) { setError(requestError.message || 'Could not start the handover.') }
    finally { setBusyKey('') }
  }

  async function decideHandover(action) {
    if (!handover) return
    setBusyKey('handover'); setError(''); setNotice('')
    try {
      const updated = action === 'approve'
        ? await managementApi.approveHandover(handover.id, {})
        : action === 'reject'
          ? await managementApi.rejectHandover(handover.id, { note: handoverReason.trim() || null })
          : await managementApi.cancelHandover(handover.id, {})
      setHandover(action === 'cancel' || updated?.status !== 'Pending' ? null : updated)
      setNotice(`Handover ${action}d.`)
    } catch (requestError) { setError(requestError.message || `Could not ${action} the handover.`) }
    finally { setBusyKey('') }
  }

  return <>
    <PageHeader title="Settings" description="Values provided by the API. Changes are validated by the backend and recorded in the audit log." />
    {!isApiConfigured() && <Panel><p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Configure the API connection to view workspace settings.</p></Panel>}
    {error && <p role="alert" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
    {notice && <p role="status" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--status-ok-bg)', color: 'var(--status-ok-fg)', fontSize: 12 }}>{notice}</p>}
    {loading && <Panel><p role="status" style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Loading settings…</p></Panel>}
    {isApiConfigured() && <>
      <Panel style={{ marginBottom: 14 }}><h2 style={{ margin: '0 0 5px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Super Admin handover</h2><p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 12 }}>A Super Admin starts a handover. A different Admin must approve it before the role changes.</p>{handover ? <><p style={{ margin: '0 0 12px', fontSize: 13 }}><b>{handover.fromName}</b> requested to hand over the role to <b>{handover.toName}</b>. Expires {new Date(handover.expiresAt).toLocaleString()}.<br /><span style={{ color: 'var(--muted)' }}>Reason: {handover.reason}</span></p>{scope === 'admin' ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" disabled={busyKey === 'handover'} onClick={() => decideHandover('approve')} style={styles.button}>Approve handover</button><button type="button" disabled={busyKey === 'handover'} onClick={() => decideHandover('reject')} style={styles.secondaryButton}>Reject</button></div> : <button type="button" disabled={busyKey === 'handover'} onClick={() => decideHandover('cancel')} style={styles.secondaryButton}>Cancel request</button>}</> : scope === 'superadmin' ? <form onSubmit={startHandover} style={{ display: 'grid', gridTemplateColumns: 'minmax(190px,1fr) minmax(220px,1.4fr) auto', alignItems: 'end', gap: 10 }}><label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>New Super Admin<select required value={handoverTarget} onChange={(event) => setHandoverTarget(event.target.value)} style={styles.input}><option value="">Choose an active person</option>{activePeople.map((person) => <option key={person.id} value={person.id}>{person.fullName}</option>)}</select></label><label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Reason<input required minLength={3} maxLength={500} value={handoverReason} onChange={(event) => setHandoverReason(event.target.value)} style={styles.input} /></label><button type="submit" disabled={busyKey === 'handover'} style={styles.button}>{busyKey === 'handover' ? 'Sending…' : 'Request handover'}</button></form> : <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>No handover is waiting for approval.</p>}</Panel>
      {invitation && <Panel style={{ marginBottom: 14 }}><h2 style={{ margin: '0 0 5px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Invitations</h2><p style={{ margin: '0 0 16px', color: 'var(--muted)', fontSize: 12 }}>New invitation expiry and reminder timing. Existing links keep their original expiry.</p><form onSubmit={saveInvitationSettings} style={{ display: 'flex', alignItems: 'end', gap: 12, flexWrap: 'wrap' }}><label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 650 }}>Link expiry (hours)<input type="number" min={invitation.minExpiryHours} max={invitation.maxExpiryHours} required value={invitation.expiryHours} onChange={(event) => setInvitation({ ...invitation, expiryHours: event.target.value })} style={{ ...styles.input, width: 170 }} /></label><label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 650 }}>Reminder after (days)<input type="number" min="0" max={invitation.maxReminderDays} required value={invitation.reminderDays} onChange={(event) => setInvitation({ ...invitation, reminderDays: event.target.value })} style={{ ...styles.input, width: 170 }} /></label><button type="submit" disabled={busyKey === 'invitations'} style={styles.button}>{busyKey === 'invitations' ? 'Saving…' : 'Save invitations'}</button></form></Panel>}
      {settings.map((setting) => <Panel key={setting.key} style={{ marginBottom: 10 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><div><span style={{ color: 'var(--muted)', fontSize: 11 }}>{setting.group}</span><h2 style={{ margin: '3px 0 5px', fontSize: 15 }}>{setting.description}</h2><span style={{ color: 'var(--muted)', fontSize: 11 }}>Current value: {setting.value} · Default: {setting.defaultValue}{setting.min != null ? ` · Allowed: ${setting.min}–${setting.max}` : ''}</span></div><label style={{ display: 'grid', alignContent: 'start', gap: 5, minWidth: 150, fontSize: 11, fontWeight: 650 }}>New value{setting.kind === 'YesNo' ? <select value={reasonByKey[setting.key]?.value ?? setting.value} onChange={(event) => setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], value: event.target.value } }))} style={styles.input}><option value="true">Enabled</option><option value="false">Disabled</option></select> : <input value={reasonByKey[setting.key]?.value ?? setting.value} type={setting.kind === 'Number' ? 'number' : 'text'} min={setting.min ?? undefined} max={setting.max ?? undefined} onChange={(event) => setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], value: event.target.value } }))} style={styles.input} />}</label></div><div style={{ display: 'flex', gap: 9, alignItems: 'end', marginTop: 13, flexWrap: 'wrap' }}><label style={{ display: 'grid', flex: '1 1 280px', gap: 5, fontSize: 11, fontWeight: 650 }}>Reason for change<input required minLength={3} maxLength={500} value={reasonByKey[setting.key]?.reason || ''} onChange={(event) => setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], reason: event.target.value } }))} placeholder="This reason will be kept in the audit log" style={styles.input} /></label><button type="button" disabled={busyKey === setting.key} onClick={() => saveSetting(setting)} style={styles.secondaryButton}>{busyKey === setting.key ? 'Saving…' : 'Save setting'}</button></div></Panel>)}
      {!loading && !settings.length && !error && <Panel><p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>No editable settings were returned for this account.</p></Panel>}
    </>}
  </>
}

export default SettingsPage
