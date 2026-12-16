import { useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'

const SECTIONS = [
  { id: 'access', title: 'Access and invitations', description: 'Handover, invitation links' },
  { id: 'passkeys', title: 'Passkeys', description: 'Actions that need one' },
  { id: 'rules', title: 'Rules and defaults', description: 'Passwords, display, reminders' },
]

const groupDescriptions = {
  Passwords: 'Set the password rules for new and existing accounts.',
  Lockout: 'Choose what happens after repeated failed sign-in attempts.',
  Sessions: 'Control sign-in duration and how long a user can stay idle.',
  Lists: 'Set the default number of items shown in lists.',
  Display: 'Choose how dates and times appear in emails.',
  'Out of office': 'Set the longest absence period people can request.',
  Approvals: 'Choose when approvers are reminded about requests.',
  'Profile pictures': 'Set the upload size and supported image formats.',
}

function isEnabled(value) {
  return ['true', 'yes', 'on', 'enabled', '1'].includes(String(value).trim().toLowerCase())
}

function valuesMatch(setting, first, second) {
  return setting.kind === 'YesNo'
    ? isEnabled(first) === isEnabled(second)
    : String(first) === String(second)
}

function displayValue(setting, value) {
  return setting.kind === 'YesNo' ? (isEnabled(value) ? 'On' : 'Off') : value
}

function changeKindLabel(kind) {
  return String(kind || 'Change').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (letter) => letter.toUpperCase())
}

function actionName(setting) {
  const key = String(setting.key || '').toLowerCase()
  const description = String(setting.description || '').toLowerCase()
  const label = `${key} ${description}`
  if (/different.?account|other.?account/.test(label)) return 'Pay into a different account'
  if (/refund/.test(label)) return 'Confirm a refund'
  if (/reconcil|receipt/.test(label)) return 'Reconcile a receipt'
  if (/final.?approv/.test(label)) return 'Give final approval'
  if (/reject|return|send.?back/.test(label)) return 'Reject or send back a request'
  if (/approv/.test(label)) return 'Approve a request'
  if (/payment|pay/.test(label)) return 'Record a payment'
  return setting.description || setting.key
}

function actionDescription(setting) {
  const key = String(setting.key || '').toLowerCase()
  const description = String(setting.description || '')
  const label = `${key} ${description}`.toLowerCase()
  if (/different.?account|other.?account/.test(label)) return 'Pay into an account that isn’t the requester’s own.'
  if (/refund/.test(label)) return 'Mark money returned to Bank 78.'
  if (/reconcil|receipt/.test(label)) return 'Accept a receipt and close the payment.'
  if (/final.?approv/.test(label)) return 'The last approval before Finance pays.'
  if (/reject|return|send.?back/.test(label)) return 'Stop a request or return it with a question.'
  if (/approv/.test(label)) return 'Any approver saying yes to a request.'
  if (/payment|pay/.test(label)) return 'Send money from Bank78 for an approved request.'
  return description
}

function SettingEditor({ setting, reasonByKey, busyKey, onSettingValue, onSettingReason, onSaveSetting, onCancelSetting }) {
  const currentValue = reasonByKey[setting.key]?.value ?? setting.value
  const hasDraft = !valuesMatch(setting, currentValue, setting.value)
  return <form className="sa-setting-editor" onSubmit={(event) => { event.preventDefault(); onSaveSetting(setting) }}>
    {setting.kind === 'YesNo'
      ? <button type="button" role="switch" aria-checked={isEnabled(currentValue)} aria-label={`Require a passkey for ${actionName(setting)}`} className={`sa-switch${isEnabled(currentValue) ? ' is-on' : ''}`} onClick={() => onSettingValue(setting.key, isEnabled(currentValue) ? 'false' : 'true')}><span /></button>
      : <label className="settings-field">New value<input value={currentValue} type={setting.kind === 'Number' ? 'number' : 'text'} min={setting.min ?? undefined} max={setting.max ?? undefined} required onChange={(event) => onSettingValue(setting.key, event.target.value)} style={styles.input} /></label>}
    {hasDraft && <div className="sa-setting-change">
      <label className="settings-field">Reason for change<input required minLength={3} maxLength={500} value={reasonByKey[setting.key]?.reason || ''} onChange={(event) => onSettingReason(setting.key, event.target.value)} placeholder="Add a reason for the audit log" style={styles.input} /></label>
      <div className="sa-setting-actions">
        <button type="button" disabled={busyKey === setting.key} onClick={() => onCancelSetting(setting.key)} style={styles.secondaryButton}>Cancel</button>
        <button type="submit" disabled={busyKey === setting.key || (reasonByKey[setting.key]?.reason || '').trim().length < 3} style={styles.button}>{busyKey === setting.key ? 'Saving...' : 'Save'}</button>
      </div>
    </div>}
  </form>
}

function PasskeyPolicyCard({ title, audience, settings, ...editorProps }) {
  return <section className="sa-policy-card">
    <header className="sa-policy-card-heading"><h3>{title}</h3><span>{audience}</span></header>
    {settings.length ? settings.map((setting) => <article className="sa-policy-row" key={setting.key}>
      <div className="sa-policy-copy"><b>{actionName(setting)}</b><p>{actionDescription(setting)}</p></div>
      <SettingEditor setting={setting} {...editorProps} />
    </article>) : <p className="settings-empty">No passkey rules are available in this group.</p>}
  </section>
}

function ApprovalPasskeyCard({ roles, roleEdits, savingRole, onRoleValue, onCancelRole, onSaveRole }) {
  return <section className="sa-policy-card">
    <header className="sa-policy-card-heading"><h3>Approvals</h3><span>Approvers</span></header>
    {roles.length ? <div className="sa-approval-role-list">{roles.map((role) => {
      const id = String(role.roleId)
      const edit = roleEdits[id] || role
      const fixed = /super\s*admin/i.test(role.role || '')
      const dirty = Boolean(roleEdits[id])
      return <article className="sa-approval-role" key={id}>
        <div className="sa-approval-role-heading"><div><b>{role.role}</b><small>{role.departmentName || 'Department approval stage'}</small></div>{fixed && <span>Always on</span>}</div>
        {fixed ? <div className="sa-approval-role-fixed">Passkey always required</div> : <div className="sa-approval-role-options">
          <label><span>Require passkey</span><button type="button" role="switch" aria-checked={Boolean(edit.requiresPasskey)} aria-label={`Require passkey for ${role.role}`} className={`sa-switch${edit.requiresPasskey ? ' is-on' : ''}`} onClick={() => onRoleValue(id, 'requiresPasskey', !edit.requiresPasskey)}><span /></button></label>
          <label><span>Allow skip if unavailable</span><button type="button" role="switch" aria-checked={Boolean(edit.canBeBypassed)} aria-label={`Allow ${role.role} approval to be skipped when unavailable`} className={`sa-switch${edit.canBeBypassed ? ' is-on' : ''}`} onClick={() => onRoleValue(id, 'canBeBypassed', !edit.canBeBypassed)}><span /></button></label>
        </div>}
        {dirty && <div className="sa-approval-role-actions"><button type="button" disabled={savingRole === id} onClick={() => onCancelRole(id)} style={styles.secondaryButton}>Cancel</button><button type="button" disabled={savingRole === id} onClick={() => onSaveRole(role)} style={styles.button}>{savingRole === id ? 'Saving…' : 'Save'}</button></div>}
      </article>
    })}</div> : <p className="settings-empty">Approval stages will appear here when roles are assigned to a department ladder.</p>}
  </section>
}

function EditableRule({ setting, props }) {
  const { reasonByKey, busyKey, onSettingValue, onSettingReason, onSaveSetting, onCancelSetting } = props
  const [isEditing, setIsEditing] = useState(false)
  const currentValue = reasonByKey[setting.key]?.value ?? setting.value
  const hasDraft = !valuesMatch(setting, currentValue, setting.value)
  return <article className="sa-rule-row">
    <div className="sa-rule-copy"><b>{setting.description}</b><span>Current: <strong>{displayValue(setting, setting.value)}</strong></span></div>
    <span className="settings-item-kind">{setting.kind === 'YesNo' ? 'On / off' : setting.kind === 'Number' ? 'Number' : 'Text'}</span>
    <button type="button" className="sa-rule-edit" aria-label={`${isEditing ? 'Close' : 'Change'} ${setting.description}`} aria-expanded={isEditing} onClick={() => setIsEditing((open) => !open)}>{isEditing ? '−' : '+'}</button>
    {isEditing && <form className="sa-rule-editor" onSubmit={async (event) => { event.preventDefault(); const result = await onSaveSetting(setting); if (result !== false) setIsEditing(false) }}>
      <label className="settings-field">New value{setting.kind === 'YesNo'
        ? <select value={isEnabled(currentValue) ? 'true' : 'false'} onChange={(event) => onSettingValue(setting.key, event.target.value)} style={styles.input}><option value="true">Enabled</option><option value="false">Disabled</option></select>
        : <input value={currentValue} type={setting.kind === 'Number' ? 'number' : 'text'} min={setting.min ?? undefined} max={setting.max ?? undefined} required onChange={(event) => onSettingValue(setting.key, event.target.value)} style={styles.input} />}</label>
      <label className="settings-field">Reason for change<input required minLength={3} maxLength={500} value={reasonByKey[setting.key]?.reason || ''} onChange={(event) => onSettingReason(setting.key, event.target.value)} placeholder="Add a reason for the audit log" style={styles.input} /></label>
      <div className="sa-setting-actions"><button type="button" disabled={busyKey === setting.key} onClick={() => { onCancelSetting(setting.key); setIsEditing(false) }} style={styles.secondaryButton}>Cancel</button><button type="submit" disabled={busyKey === setting.key || !hasDraft || (reasonByKey[setting.key]?.reason || '').trim().length < 3} style={styles.button}>{busyKey === setting.key ? 'Saving...' : 'Save setting'}</button></div>
    </form>}
  </article>
}

function SuperAdminSettingsWorkspace(props) {
  const {
    settings, invitation, reasonByKey, loading, error, notice, onDismissError, onDismissNotice, handover, activePeople,
    handoverTarget, handoverReason, passkeys, passkeyPassword, passkeyName,
    pendingChanges, approvalRoles, approvalRoleEdits, savingApprovalRole, busyKey, onSetInvitation, onSetHandoverTarget, onSetHandoverReason,
    onSetPasskeyPassword, onSetPasskeyName, onSettingValue, onSettingReason,
    onSaveSetting, onSaveInvitation, onStartHandover, onDecideHandover,
    onRegisterPasskey, onRemovePasskey, onDecidePendingChange, onCancelSetting,
    onApprovalRoleValue, onCancelApprovalRole, onSaveApprovalRole,
  } = props
  const [activeSection, setActiveSection] = useState('access')
  const settingList = Array.isArray(settings) ? settings : []
  const passkeySettings = settingList.filter((setting) => /passkey/i.test(`${setting.group || ''} ${setting.key || ''}`))
  const policyGroups = [
    { title: 'Payments', audience: 'Finance', settings: passkeySettings.filter((setting) => /ForPayments|ForReconciliation|ForRefundConfirmation/i.test(setting.key || '')) },
    { title: 'People and access', audience: 'Admins', settings: passkeySettings.filter((setting) => /SuperAdmin\.(RoleAccess|AdminAccounts)/i.test(setting.key || '')) },
    { title: 'Workspace', audience: 'Super Admin', settings: passkeySettings.filter((setting) => /SuperAdmin\.(SecuritySettings|Handover|PendingChanges)/i.test(setting.key || '')) },
  ]
  const ruleGroups = settingList.filter((setting) => !passkeySettings.includes(setting)).reduce((groups, setting) => {
    const name = setting.group || 'Other'
    groups[name] ||= []
    groups[name].push(setting)
    return groups
  }, {})
  const editorProps = { reasonByKey, busyKey, onSettingValue, onSettingReason, onSaveSetting, onCancelSetting }

  return <div className="settings-page settings-superadmin">
    <PageHeader title="Settings" description="Manage invitations, account security, and the rules used across the workspace." />
    <FeedbackToast message={error} type="error" onClose={onDismissError} />
    <FeedbackToast message={notice} type="success" onClose={onDismissNotice} />
    <div className="settings-superadmin-layout">
      <nav className="sa-settings-nav" aria-label="Settings sections">
        {SECTIONS.map((section) => <button type="button" key={section.id} className={`sa-settings-nav-item${activeSection === section.id ? ' is-active' : ''}`} aria-current={activeSection === section.id ? 'page' : undefined} onClick={() => setActiveSection(section.id)}>
          <span>{section.title}</span><small>{section.description}</small>
          {section.id === 'review' && pendingChanges.length > 0 && <b className="sa-settings-count">{pendingChanges.length}</b>}
        </button>)}
      </nav>
      <main className="sa-settings-content" aria-live="polite">
        {loading ? <Panel><p role="status" className="settings-empty">Loading settings...</p></Panel> : <>
          {activeSection === 'access' && <>
            <h2 className="sa-settings-title">Access and invitations</h2>
            <div className="sa-settings-grid">
              <Panel className="settings-panel sa-settings-card">
                <div className="settings-section-heading"><div><h2>Super Admin handover</h2><p>Offer the role to another active person. They accept from their own account, and the role changes once.</p></div><span className="settings-icon-badge" aria-hidden="true">↗</span></div>
                {handover ? <div className="settings-request-card">
                  <p><b>{handover.fromName}</b> requested to hand over the role to <b>{handover.toName}</b>.</p>
                  <p className="settings-muted">Expires {new Date(handover.expiresAt).toLocaleString()}</p>
                  {handover.reason && <p className="settings-reason-note">Reason: {handover.reason}</p>}
                  <button type="button" disabled={busyKey === 'handover'} onClick={() => onDecideHandover('cancel')} style={styles.secondaryButton}>{busyKey === 'handover' ? 'Cancelling...' : 'Cancel request'}</button>
                </div> : <form className="sa-card-form" onSubmit={onStartHandover}>
                  <label className="settings-field">New Super Admin<select required value={handoverTarget} onChange={(event) => onSetHandoverTarget(event.target.value)} style={styles.input}><option value="">Choose an active person</option>{activePeople.map((person) => <option key={person.id} value={person.id}>{person.fullName}</option>)}</select></label>
                  <label className="settings-field">Reason<input required minLength={3} maxLength={500} value={handoverReason} onChange={(event) => onSetHandoverReason(event.target.value)} placeholder="Why are you handing over?" style={styles.input} /></label>
                  <button type="submit" disabled={busyKey === 'handover'} style={styles.button}>{busyKey === 'handover' ? 'Sending...' : 'Request handover'}</button>
                </form>}
              </Panel>
              {invitation && <Panel className="settings-panel sa-settings-card">
                <div className="settings-section-heading"><div><h2>Invitations</h2><p>Timings for new invitation links. Existing links keep their expiry.</p></div><span className="settings-icon-badge settings-icon-mint" aria-hidden="true">✉</span></div>
                <form className="sa-card-form" onSubmit={onSaveInvitation}>
                  <div className="sa-invitation-fields">
                    <label className="settings-field">Link expires after (hours)<input type="number" min={invitation.minExpiryHours} max={invitation.maxExpiryHours} required value={invitation.expiryHours} onChange={(event) => onSetInvitation({ ...invitation, expiryHours: event.target.value })} style={styles.input} /><small>{invitation.minExpiryHours} to {invitation.maxExpiryHours} hours</small></label>
                    <label className="settings-field">Reminder after (days)<input type="number" min="0" max={invitation.maxReminderDays} required value={invitation.reminderDays} onChange={(event) => onSetInvitation({ ...invitation, reminderDays: event.target.value })} style={styles.input} /><small>0 turns reminders off</small></label>
                  </div>
                  <button type="submit" disabled={busyKey === 'invitations'} style={styles.button}>{busyKey === 'invitations' ? 'Saving...' : 'Save invitation settings'}</button>
                </form>
              </Panel>}
            </div>
          </>}

          {activeSection === 'passkeys' && <>
            <h2 className="sa-settings-title">Passkeys</h2>
            <Panel className="settings-panel sa-passkey-workspace">
              <header className="sa-passkey-heading"><h2>Actions that need a passkey</h2><p>Choose which actions people must confirm with a passkey (Face ID, a fingerprint or their device PIN). Anyone without a passkey is asked to add one before they can do it.</p></header>
              <div className="sa-policy-grid">
                <PasskeyPolicyCard {...policyGroups[0]} {...editorProps} />
                <ApprovalPasskeyCard roles={approvalRoles || []} roleEdits={approvalRoleEdits || {}} savingRole={savingApprovalRole} onRoleValue={onApprovalRoleValue} onCancelRole={onCancelApprovalRole} onSaveRole={onSaveApprovalRole} />
                <PasskeyPolicyCard {...policyGroups[1]} {...editorProps} />
                <PasskeyPolicyCard {...policyGroups[2]} {...editorProps} />
              </div>
            </Panel>
            <Panel className="settings-panel settings-passkey-panel sa-account-passkeys">
              <div className="settings-section-heading"><div><h2>Your passkeys</h2><p>Passkeys registered to your Super Admin account.</p></div><span className="settings-count-badge">{passkeys.length} saved</span></div>
              {passkeys.length > 0 ? <div className="settings-passkey-list">{passkeys.map((passkey) => <div key={passkey.id} className="settings-passkey-row">
                <span className="settings-passkey-mark" aria-hidden="true">✓</span><span className="settings-passkey-info"><b>{passkey.name || 'Passkey'}</b><small>Added {new Date(passkey.createdAt).toLocaleDateString()}{passkey.isSynced ? ' - synced' : ''}</small></span>
                <button type="button" disabled={busyKey === `passkey-${passkey.id}`} onClick={() => onRemovePasskey(passkey.id)} style={styles.secondaryButton}>{busyKey === `passkey-${passkey.id}` ? 'Removing...' : 'Remove'}</button>
              </div>)}</div> : <p className="settings-empty">No passkeys are registered yet.</p>}
              <form className="sa-card-form sa-register-passkey" onSubmit={onRegisterPasskey}>
                <label className="settings-field">Confirm your current password<input type="password" autoComplete="current-password" required value={passkeyPassword} onChange={(event) => onSetPasskeyPassword(event.target.value)} style={styles.input} /></label>
                <label className="settings-field">Name this device<input maxLength={50} value={passkeyName} onChange={(event) => onSetPasskeyName(event.target.value)} placeholder="For example, Work laptop" style={styles.input} /></label>
                <button type="submit" disabled={busyKey === 'passkey'} style={styles.button}>{busyKey === 'passkey' ? 'Starting...' : 'Add a passkey'}</button>
              </form>
            </Panel>
          </>}

          {activeSection === 'rules' && <>
            <h2 className="sa-settings-title">Rules and defaults</h2>
            <p className="sa-settings-intro">Open a setting to change it. Each change needs a reason for the audit log.</p>
            {Object.keys(ruleGroups).length ? <div className="sa-rule-groups">{Object.entries(ruleGroups).map(([group, groupSettings]) => <Panel className="settings-panel sa-rule-group" key={group}>
              <header><h3>{group}</h3><p>{groupDescriptions[group] || `Manage the ${group.toLowerCase()} options used across the workspace.`}</p></header>
              <div className="sa-rule-list">{groupSettings.map((setting) => <EditableRule key={setting.key} setting={setting} props={editorProps} />)}</div>
            </Panel>)}</div> : <Panel className="settings-panel"><p className="settings-empty">No editable settings were returned for this account.</p></Panel>}
          </>}
        </>}
      </main>
    </div>
  </div>
}

export default SuperAdminSettingsWorkspace
