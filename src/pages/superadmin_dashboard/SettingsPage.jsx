import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'
import { passkeyApi } from '../../services/passkeyApi.js'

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
  const [passkeys, setPasskeys] = useState([])
  const [passkeyPassword, setPasskeyPassword] = useState('')
  const [passkeyName, setPasskeyName] = useState('')
  const [pendingChanges, setPendingChanges] = useState([])

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    Promise.allSettled([managementApi.listSettings(), managementApi.getInvitationSettings(), managementApi.getHandover(), managementApi.listUsers({ status: 'Active', page: 1, pageSize: 100 }), passkeyApi.list(), managementApi.pendingChanges({ status: 'Pending', page: 1, pageSize: 100 })])
      .then(([settingsResult, invitesResult, handoverResult, peopleResult, passkeyResult, changeResult]) => {
        if (!active) return
        if (settingsResult.status === 'fulfilled') setSettings(settingsResult.value || [])
        else setError(settingsResult.reason?.message || 'Could not load settings.')
        if (invitesResult.status === 'fulfilled') setInvitation(invitesResult.value)
        else setError((current) => current || invitesResult.reason?.message || 'Could not load invitation settings.')
        if (handoverResult.status === 'fulfilled') setHandover(handoverResult.value)
        else setError((current) => current || handoverResult.reason?.message || 'Could not load Super Admin handover.')
        if (peopleResult.status === 'fulfilled') setActivePeople(peopleResult.value?.items || [])
        else setError((current) => current || peopleResult.reason?.message || 'Could not load active users.')
        if (passkeyResult.status === 'fulfilled') setPasskeys(Array.isArray(passkeyResult.value) ? passkeyResult.value : [])
        if (changeResult.status === 'fulfilled') setPendingChanges(changeResult.value?.items || changeResult.value || [])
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
      if (updated?.id && updated?.kind) {
        setNotice('Sent to the Super Admin for approval. The setting stays unchanged until approved.')
        setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], reason: '' } }))
        return
      }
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

  async function registerPasskey(event) {
    event.preventDefault(); setBusyKey('passkey'); setError(''); setNotice('')
    try {
      const created = await passkeyApi.register(passkeyPassword, passkeyName.trim() || 'This device')
      setPasskeys((current) => [...current, created]); setPasskeyPassword(''); setPasskeyName('')
      setNotice('Passkey added to your account.')
    } catch (requestError) { setError(requestError.message || 'Could not add a passkey.') }
    finally { setBusyKey('') }
  }

  async function removePasskey(id) {
    setBusyKey(`passkey-${id}`); setError(''); setNotice('')
    try { await passkeyApi.remove(id); setPasskeys((current) => current.filter((item) => item.id !== id)); setNotice('Passkey removed.') }
    catch (requestError) { setError(requestError.message || 'Could not remove the passkey.') }
    finally { setBusyKey('') }
  }

  async function decidePendingChange(change, action) {
    setBusyKey(`change-${change.id}`); setError(''); setNotice('')
    try {
      let result
      if (action === 'approve') result = await managementApi.approvePendingChange(change.id)
      else if (action === 'reject') {
        const note = window.prompt('Add a reason for rejecting this change.')
        if (!note?.trim()) { setBusyKey(''); return }
        result = await managementApi.rejectPendingChange(change.id, note.trim())
      } else result = await managementApi.cancelPendingChange(change.id)
      setPendingChanges((current) => current.filter((item) => item.id !== change.id))
      setNotice(action === 'approve' ? 'Change approved.' : action === 'reject' ? 'Change rejected.' : 'Change request cancelled.')
      if (action === 'approve' && change.kind === 'SettingChange') {
        const refreshed = await managementApi.listSettings()
        setSettings(refreshed || [])
      }
      return result
    } catch (requestError) { setError(requestError.message || 'Could not update the pending change.') }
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
      <Panel style={{ marginBottom: 14 }}><h2 style={{ margin: '0 0 5px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Passkeys for this account</h2><p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 12 }}>Register Face ID, fingerprint or a device PIN for approval and payment confirmations required by your workspace.</p>{passkeys.map((passkey) => <div key={passkey.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '9px 0', borderTop: '1px solid var(--line-soft)', fontSize: 12 }}><span><b>{passkey.name || 'Passkey'}</b><small style={{ display: 'block', color: 'var(--muted)' }}>Added {new Date(passkey.createdAt).toLocaleDateString()}{passkey.isSynced ? ' · synced' : ''}</small></span><button type="button" disabled={busyKey === `passkey-${passkey.id}`} onClick={() => removePasskey(passkey.id)} style={styles.secondaryButton}>Remove</button></div>)}{passkeys.length === 0 && <p style={{ color: 'var(--muted)', fontSize: 12 }}>No passkeys registered yet.</p>}<form onSubmit={registerPasskey} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr)) auto', alignItems: 'end', gap: 10, marginTop: 12 }}><label style={{ display: 'grid', gap: 5, fontSize: 11, fontWeight: 650 }}>Current password<input type="password" autoComplete="current-password" required value={passkeyPassword} onChange={(event) => setPasskeyPassword(event.target.value)} style={styles.input} /></label><label style={{ display: 'grid', gap: 5, fontSize: 11, fontWeight: 650 }}>Device name<input maxLength={50} value={passkeyName} onChange={(event) => setPasskeyName(event.target.value)} placeholder="Work laptop" style={styles.input} /></label><button type="submit" disabled={busyKey === 'passkey'} style={styles.button}>{busyKey === 'passkey' ? 'Starting…' : 'Add passkey'}</button></form></Panel>
      <Panel style={{ marginBottom: 14 }}><h2 style={{ margin: '0 0 5px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>{scope === 'superadmin' ? 'Changes waiting for you' : 'Your pending changes'}</h2><p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 12 }}>{scope === 'superadmin' ? 'Review security and workflow changes requested by Admins.' : 'Changes that need Super Admin approval remain pending until reviewed.'}</p>{pendingChanges.length ? pendingChanges.map((change) => <div key={change.id} style={{ padding: '12px 0', borderTop: '1px solid var(--line-soft)' }}><b style={{ fontSize: 13 }}>{change.summary}</b><p style={{ margin: '4px 0 10px', color: 'var(--muted)', fontSize: 11 }}>{change.kind} · Requested by {change.requestedBy || 'you'} · {change.reason || 'No reason provided'}</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{scope === 'superadmin' ? <><button type="button" disabled={busyKey === `change-${change.id}`} onClick={() => decidePendingChange(change, 'approve')} style={styles.button}>Approve</button><button type="button" disabled={busyKey === `change-${change.id}`} onClick={() => decidePendingChange(change, 'reject')} style={styles.secondaryButton}>Reject</button></> : <button type="button" disabled={busyKey === `change-${change.id}`} onClick={() => decidePendingChange(change, 'cancel')} style={styles.secondaryButton}>Cancel request</button>}</div></div>) : <p style={{ color: 'var(--muted)', fontSize: 12 }}>No changes are waiting for review.</p>}</Panel>
      {settings.map((setting) => <Panel key={setting.key} style={{ marginBottom: 10 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><div><span style={{ color: 'var(--muted)', fontSize: 11 }}>{setting.group}</span><h2 style={{ margin: '3px 0 5px', fontSize: 15 }}>{setting.description}</h2><span style={{ color: 'var(--muted)', fontSize: 11 }}>Current value: {setting.value} · Default: {setting.defaultValue}{setting.min != null ? ` · Allowed: ${setting.min}–${setting.max}` : ''}</span></div><label style={{ display: 'grid', alignContent: 'start', gap: 5, minWidth: 150, fontSize: 11, fontWeight: 650 }}>New value{setting.kind === 'YesNo' ? <select value={reasonByKey[setting.key]?.value ?? setting.value} onChange={(event) => setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], value: event.target.value } }))} style={styles.input}><option value="true">Enabled</option><option value="false">Disabled</option></select> : <input value={reasonByKey[setting.key]?.value ?? setting.value} type={setting.kind === 'Number' ? 'number' : 'text'} min={setting.min ?? undefined} max={setting.max ?? undefined} onChange={(event) => setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], value: event.target.value } }))} style={styles.input} />}</label></div><div style={{ display: 'flex', gap: 9, alignItems: 'end', marginTop: 13, flexWrap: 'wrap' }}><label style={{ display: 'grid', flex: '1 1 280px', gap: 5, fontSize: 11, fontWeight: 650 }}>Reason for change<input required minLength={3} maxLength={500} value={reasonByKey[setting.key]?.reason || ''} onChange={(event) => setReasonByKey((current) => ({ ...current, [setting.key]: { ...current[setting.key], reason: event.target.value } }))} placeholder="This reason will be kept in the audit log" style={styles.input} /></label><button type="button" disabled={busyKey === setting.key} onClick={() => saveSetting(setting)} style={styles.secondaryButton}>{busyKey === setting.key ? 'Saving…' : 'Save setting'}</button></div></Panel>)}
      {!loading && !settings.length && !error && <Panel><p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>No editable settings were returned for this account.</p></Panel>}
    </>}
  </>
}

export default SettingsPage
