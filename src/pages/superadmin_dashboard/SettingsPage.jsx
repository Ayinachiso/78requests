import { useEffect, useState } from 'react'
import SettingsWorkspace from './SettingsWorkspace.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { useActionDialog } from '../../components/useActionDialog.jsx'

function SettingsPage({ scope = 'superadmin' }) {
  const { prompt, dialog } = useActionDialog()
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
        setReasonByKey((current) => ({ ...current, [setting.key]: { value: setting.value, reason: '' } }))
        return
      }
      setSettings((current) => current.map((item) => item.key === setting.key ? updated : item))
      setReasonByKey((current) => ({ ...current, [setting.key]: { value: updated.value, reason: '' } }))
      setNotice(`${setting.description || 'Setting'} updated and recorded in the audit log.`)
    } catch (requestError) { setError(requestError.message || 'Could not update this setting.'); return false }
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
    let rejectionNote = ''
    if (action === 'reject') {
      rejectionNote = await prompt({
        title: 'Reject this change?',
        message: 'Add a reason so the person who requested it understands the decision.',
        label: 'Reason for rejecting',
        placeholder: 'Write a short reason',
        submitLabel: 'Reject change',
        minLength: 3,
        maxLength: 500,
        intent: 'danger',
      })
      if (!rejectionNote) return
    }
    setBusyKey(`change-${change.id}`); setError(''); setNotice('')
    try {
      let result
      if (action === 'approve') result = await managementApi.approvePendingChange(change.id)
      else if (action === 'reject') result = await managementApi.rejectPendingChange(change.id, rejectionNote)
      else result = await managementApi.cancelPendingChange(change.id)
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
  {dialog}
  <SettingsWorkspace
    scope={scope}
    settings={settings}
    invitation={invitation}
    reasonByKey={reasonByKey}
    loading={loading}
    error={error}
    notice={notice}
    handover={handover}
    activePeople={activePeople}
    handoverTarget={handoverTarget}
    handoverReason={handoverReason}
    passkeys={passkeys}
    passkeyPassword={passkeyPassword}
    passkeyName={passkeyName}
    pendingChanges={pendingChanges}
    busyKey={busyKey}
    onSetInvitation={setInvitation}
    onSetHandoverTarget={setHandoverTarget}
    onSetHandoverReason={setHandoverReason}
    onSetPasskeyPassword={setPasskeyPassword}
    onSetPasskeyName={setPasskeyName}
    onSettingValue={(key, value) => setReasonByKey((current) => ({ ...current, [key]: { ...current[key], value } }))}
    onSettingReason={(key, reason) => setReasonByKey((current) => ({ ...current, [key]: { ...current[key], reason } }))}
    onCancelSetting={(key) => setReasonByKey((current) => { const next = { ...current }; delete next[key]; return next })}
    onSaveSetting={saveSetting}
    onSaveInvitation={saveInvitationSettings}
    onStartHandover={startHandover}
    onDecideHandover={decideHandover}
    onRegisterPasskey={registerPasskey}
    onRemovePasskey={removePasskey}
    onDecidePendingChange={decidePendingChange}
  />
  </>
}

export default SettingsPage
