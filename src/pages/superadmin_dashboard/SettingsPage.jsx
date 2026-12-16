import { useEffect, useState } from 'react'
import SettingsWorkspace from './SettingsWorkspace.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import { useActionDialog } from '../../components/useActionDialog.jsx'

function normalizeSettingsList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.settings)) return value.settings
  return []
}

function SettingsPage({ scope = 'superadmin', currentUser }) {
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
  const [approvalRoles, setApprovalRoles] = useState([])
  const [approvalRoleEdits, setApprovalRoleEdits] = useState({})
  const [savingApprovalRole, setSavingApprovalRole] = useState("")

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    const peoplePromise = scope === 'superadmin' ? managementApi.listUsers({ status: 'Active', page: 1, pageSize: 100 }) : Promise.resolve({ items: [] })
    const departmentsPromise = scope === 'superadmin' ? managementApi.listManagedDepartments({ active: true }) : Promise.resolve([])
    const handoverPromise = scope === 'superadmin' ? managementApi.getHandover() : Promise.resolve(null)
    Promise.allSettled([managementApi.listSettings(), managementApi.getInvitationSettings(), handoverPromise, peoplePromise, passkeyApi.list(), managementApi.pendingChanges({ status: 'Pending', page: 1, pageSize: 100 }), departmentsPromise])
      .then(async ([settingsResult, invitesResult, handoverResult, peopleResult, passkeyResult, changeResult, departmentsResult]) => {
        if (!active) return
        if (settingsResult.status === 'fulfilled') setSettings(normalizeSettingsList(settingsResult.value))
        else setError(settingsResult.reason?.message || 'Could not load settings.')
        if (invitesResult.status === 'fulfilled') setInvitation(invitesResult.value)
        else setError((current) => current || invitesResult.reason?.message || 'Could not load invitation settings.')
        if (handoverResult.status === 'fulfilled') setHandover(handoverResult.value)
        else setError((current) => current || handoverResult.reason?.message || 'Could not load Super Admin handover.')
        if (peopleResult.status === 'fulfilled') setActivePeople((peopleResult.value?.items || []).filter((person) => String(person.id) !== String(currentUser?.id) && !/compliance|auditor/i.test(person.role || '')))
        else setError((current) => current || peopleResult.reason?.message || 'Could not load active users.')
        if (passkeyResult.status === 'fulfilled') setPasskeys(Array.isArray(passkeyResult.value) ? passkeyResult.value : [])
        if (changeResult.status === 'fulfilled') setPendingChanges(changeResult.value?.items || changeResult.value || [])
        if (departmentsResult.status === 'fulfilled') {
          const departments = Array.isArray(departmentsResult.value) ? departmentsResult.value : departmentsResult.value?.items || []
          const hierarchies = await Promise.allSettled(departments.map((department) => managementApi.getDepartmentApprovalHierarchy(department.id)))
          if (!active) return
          const byRole = new Map()
          hierarchies.forEach((result) => {
            if (result.status !== 'fulfilled') return
            for (const rung of result.value?.rungs || []) {
              const roleId = String(rung.roleId || rung.role?.id || '')
              if (!roleId || byRole.has(roleId)) continue
              byRole.set(roleId, {
                roleId,
                role: typeof rung.role === 'string' ? rung.role : rung.role?.name || rung.roleName || 'Approval role',
                departmentName: rung.departmentName || departments.find((department) => String(department.id) === String(result.value?.departmentId))?.name || '',
                requiresPasskey: Boolean(rung.requiresPasskey),
                canBeBypassed: Boolean(rung.canBeBypassed),
              })
            }
          })
          setApprovalRoles([...byRole.values()].sort((a, b) => String(a.role).localeCompare(String(b.role))))
        } else setError((current) => current || departmentsResult.reason?.message || 'Could not load approval roles.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [currentUser?.id, scope])

  async function saveSetting(setting) {
    const reason = reasonByKey[setting.key]?.reason?.trim()
    const value = reasonByKey[setting.key]?.value ?? setting.value
    if (!reason || reason.length < 3) { setError('Enter a reason of at least 3 characters for the audit log.'); return }
    setBusyKey(setting.key); setError(''); setNotice('')
    try {
      const updated = await passkeyApi.runProtectedAction('ChangeSecuritySetting', null, (confirmation) => managementApi.updateSetting(setting.key, { value: String(value), reason }, confirmation), false, setting.key)
      if (updated?.id && updated?.kind) {
        setNotice('Sent to the Super Admin for approval. The setting stays unchanged until approved.')
        setReasonByKey((current) => ({ ...current, [setting.key]: { value: setting.value, reason: '' } }))
        return
      }
      setSettings((current) => normalizeSettingsList(current).map((item) => item.key === setting.key ? updated : item))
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
      setHandover(await passkeyApi.runProtectedAction('StartHandover', handoverTarget, (confirmation) => managementApi.startHandover({ toUserId: handoverTarget, reason: handoverReason.trim() }, confirmation)))
      setNotice('Handover offer sent. The selected person must accept it from their own account within seven days.')
      setHandoverReason('')
    } catch (requestError) { setError(requestError.message || 'Could not start the handover.') }
    finally { setBusyKey('') }
  }

  async function decideHandover(action) {
    if (!handover) return
    setBusyKey('handover'); setError(''); setNotice('')
    try {
      if (action !== 'cancel') throw new Error('Only the selected person can accept or decline a handover.')
      await managementApi.cancelHandover(handover.id, {})
      setHandover(null)
      setNotice('Handover offer cancelled.')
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
      if (action === 'approve') result = await passkeyApi.runProtectedAction('ApprovePendingChange', change.id, (confirmation) => managementApi.approvePendingChange(change.id, {}, confirmation))
      else if (action === 'reject') result = await managementApi.rejectPendingChange(change.id, rejectionNote)
      else result = await managementApi.cancelPendingChange(change.id)
      setPendingChanges((current) => current.filter((item) => item.id !== change.id))
      setNotice(action === 'approve' ? 'Change approved.' : action === 'reject' ? 'Change rejected.' : 'Change request cancelled.')
      if (action === 'approve' && change.kind === 'SettingChange') {
        const refreshed = await managementApi.listSettings()
        setSettings(normalizeSettingsList(refreshed))
      }
      return result
    } catch (requestError) { setError(requestError.message || 'Could not update the pending change.') }
    finally { setBusyKey('') }
  }

  async function saveApprovalRole(role) {
    const roleId = String(role.roleId)
    const draft = approvalRoleEdits[roleId] || role
    setSavingApprovalRole(roleId); setError(''); setNotice('')
    try {
      const updated = await managementApi.updateRoleApprovalSettings(roleId, {
        requiresPasskey: Boolean(draft.requiresPasskey),
        canBeBypassed: Boolean(draft.canBeBypassed),
      })
      if (updated?.kind || updated?.status === 202) {
        setNotice('Approval security change sent to the Super Admin for review.')
      } else {
        setApprovalRoles((current) => current.map((item) => String(item.roleId) === roleId ? { ...item, ...updated } : item))
        setApprovalRoleEdits((current) => { const next = { ...current }; delete next[roleId]; return next })
        setNotice(`${role.role} approval security updated.`)
      }
    } catch (requestError) { setError(requestError.message || 'Could not update approval security.') }
    finally { setSavingApprovalRole('') }
  }

  return <>
  {dialog}
    <SettingsWorkspace
    scope={scope}
      currentUser={currentUser}
    settings={settings}
    invitation={invitation}
    reasonByKey={reasonByKey}
    loading={loading}
    error={error}
    notice={notice}
    onDismissError={() => setError('')}
    onDismissNotice={() => setNotice('')}
    handover={handover}
    activePeople={activePeople}
    handoverTarget={handoverTarget}
    handoverReason={handoverReason}
    passkeys={passkeys}
    passkeyPassword={passkeyPassword}
    passkeyName={passkeyName}
    pendingChanges={pendingChanges}
    approvalRoles={approvalRoles}
    approvalRoleEdits={approvalRoleEdits}
    savingApprovalRole={savingApprovalRole}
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
    onApprovalRoleValue={(roleId, key, value) => setApprovalRoleEdits((current) => ({ ...current, [roleId]: { ...(current[roleId] || approvalRoles.find((item) => String(item.roleId) === String(roleId))), [key]: value } }))}
    onCancelApprovalRole={(roleId) => setApprovalRoleEdits((current) => { const next = { ...current }; delete next[roleId]; return next })}
    onSaveApprovalRole={saveApprovalRole}
  />
  </>
}

export default SettingsPage
