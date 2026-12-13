import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import SuperAdminSettingsWorkspace from './SuperAdminSettingsWorkspace.jsx'
import '../../styles/settings.css'

const groupDescriptions = {
  Passwords: 'Set the password rules for new and existing accounts.',
  Lockout: 'Choose what happens after repeated failed sign-in attempts.',
  Sessions: 'Control sign-in duration and how long a user can stay idle.',
  Lists: 'Set the default number of items shown in lists.',
  Display: 'Choose how dates and times appear in emails.',
  'Out of office': 'Set the longest absence period people can request.',
  Approvals: 'Choose when approvers are reminded about requests.',
  'Profile pictures': 'Set the upload size and supported image formats.',
  Passkeys: 'Require passkey confirmation for sensitive Finance actions.',
}

function SettingsWorkspace(props) {
  const {
    scope, settings, invitation, reasonByKey, loading, error, notice, handover,
    activePeople, handoverTarget, handoverReason, passkeys, passkeyPassword,
    passkeyName, pendingChanges, busyKey, onSetInvitation, onSetHandoverTarget,
    onSetHandoverReason, onSetPasskeyPassword, onSetPasskeyName, onSettingValue,
    onSettingReason, onSaveSetting, onSaveInvitation, onStartHandover,
    onDecideHandover, onRegisterPasskey, onRemovePasskey, onDecidePendingChange,
  } = props
  if (scope === 'superadmin') return <SuperAdminSettingsWorkspace {...props} />

  const settingGroups = settings.reduce((groups, setting) => {
    const name = setting.group || 'Other'
    groups[name] ||= []
    groups[name].push(setting)
    return groups
  }, {})

  return <div className="settings-page">
    <PageHeader title="Settings" description="Manage invitations, account security, and the rules used across the workspace." />

    <nav className="settings-jumpbar" aria-label="Settings sections">
      <a href="#settings-handover">Role handover</a>
      <a href="#settings-invitations">Invitations</a>
      <a href="#settings-passkeys">Your passkeys</a>
      <a href="#settings-review">Changes to review{pendingChanges.length > 0 ? <span>{pendingChanges.length}</span> : null}</a>
      <a href="#settings-workspace">Workspace rules</a>
    </nav>

    {error && <p className="settings-feedback settings-error" role="alert">{error}</p>}
    {notice && <p className="settings-feedback settings-success" role="status">{notice}</p>}

    {loading && <Panel><p role="status" className="settings-empty">Loading settings...</p></Panel>}

    {!loading && <>
      <div className="settings-primary-grid">
        <Panel className="settings-panel" style={{ marginBottom: 0 }}>
          <section id="settings-handover" className="settings-section-anchor">
            <div className="settings-section-heading">
              <div><span className="settings-kicker">Access and ownership</span><h2>Super Admin handover</h2><p>Move the Super Admin role through a request another Admin approves.</p></div>
              <span className="settings-icon-badge" aria-hidden="true">↗</span>
            </div>
            {handover ? <div className="settings-request-card">
              <p><b>{handover.fromName}</b> requested to hand over the role to <b>{handover.toName}</b>.</p>
              <p className="settings-muted">Expires {new Date(handover.expiresAt).toLocaleString()}</p>
              {handover.reason && <p className="settings-reason-note">Reason: {handover.reason}</p>}
              {scope === 'admin'
                ? <div className="settings-actions"><button type="button" disabled={busyKey === 'handover'} onClick={() => onDecideHandover('approve')} style={styles.button}>Approve handover</button><button type="button" disabled={busyKey === 'handover'} onClick={() => onDecideHandover('reject')} style={styles.secondaryButton}>Reject</button></div>
                : <button type="button" disabled={busyKey === 'handover'} onClick={() => onDecideHandover('cancel')} style={styles.secondaryButton}>Cancel request</button>}
            </div> : scope === 'superadmin' ? <form className="settings-form-grid" onSubmit={onStartHandover}>
              <label className="settings-field">New Super Admin<select required value={handoverTarget} onChange={(event) => onSetHandoverTarget(event.target.value)} style={styles.input}><option value="">Choose an active person</option>{activePeople.map((person) => <option key={person.id} value={person.id}>{person.fullName}</option>)}</select></label>
              <label className="settings-field">Reason<input required minLength={3} maxLength={500} value={handoverReason} onChange={(event) => onSetHandoverReason(event.target.value)} placeholder="Why are you handing over?" style={styles.input} /></label>
              <button type="submit" disabled={busyKey === 'handover'} style={styles.button}>{busyKey === 'handover' ? 'Sending...' : 'Request handover'}</button>
            </form> : <p className="settings-empty">No handover is waiting for approval.</p>}
          </section>
        </Panel>

        {invitation && <Panel className="settings-panel" style={{ marginBottom: 0 }}>
          <section id="settings-invitations" className="settings-section-anchor">
            <div className="settings-section-heading">
              <div><span className="settings-kicker">People and access</span><h2>Invitations</h2><p>These timings apply to new invitation links. Existing links keep their original expiry.</p></div>
              <span className="settings-icon-badge settings-icon-mint" aria-hidden="true">✉</span>
            </div>
            <form className="settings-form-grid settings-invitation-form" onSubmit={onSaveInvitation}>
              <label className="settings-field">Link expires after (hours)<input type="number" min={invitation.minExpiryHours} max={invitation.maxExpiryHours} required value={invitation.expiryHours} onChange={(event) => onSetInvitation({ ...invitation, expiryHours: event.target.value })} style={styles.input} /><small>Allowed: {invitation.minExpiryHours} to {invitation.maxExpiryHours} hours</small></label>
              <label className="settings-field">Send reminder after (days)<input type="number" min="0" max={invitation.maxReminderDays} required value={invitation.reminderDays} onChange={(event) => onSetInvitation({ ...invitation, reminderDays: event.target.value })} style={styles.input} /><small>Enter 0 to turn reminders off</small></label>
              <button type="submit" disabled={busyKey === 'invitations'} style={styles.button}>{busyKey === 'invitations' ? 'Saving...' : 'Save invitation settings'}</button>
            </form>
          </section>
        </Panel>}
      </div>

      <Panel className="settings-panel settings-passkey-panel" style={{ marginBottom: 18 }}>
        <section id="settings-passkeys" className="settings-section-anchor">
          <div className="settings-section-heading">
            <div><span className="settings-kicker">Your sign-in</span><h2>Passkeys for this account</h2><p>Use Face ID, a fingerprint, or your device PIN when a passkey is required.</p></div>
            <span className="settings-count-badge">{passkeys.length} saved</span>
          </div>
          {passkeys.length > 0 ? <div className="settings-passkey-list">{passkeys.map((passkey) => <div key={passkey.id} className="settings-passkey-row">
            <span className="settings-passkey-mark" aria-hidden="true">✓</span>
            <span className="settings-passkey-info"><b>{passkey.name || 'Passkey'}</b><small>Added {new Date(passkey.createdAt).toLocaleDateString()}{passkey.isSynced ? ' - synced' : ''}</small></span>
            <button type="button" disabled={busyKey === `passkey-${passkey.id}`} onClick={() => onRemovePasskey(passkey.id)} style={styles.secondaryButton}>{busyKey === `passkey-${passkey.id}` ? 'Removing...' : 'Remove'}</button>
          </div>)}</div> : <p className="settings-empty">No passkeys are registered yet. Add one to make approvals that require a passkey easier to confirm.</p>}
          <form className="settings-form-grid settings-passkey-form" onSubmit={onRegisterPasskey}>
            <label className="settings-field">Confirm your current password<input type="password" autoComplete="current-password" required value={passkeyPassword} onChange={(event) => onSetPasskeyPassword(event.target.value)} style={styles.input} /></label>
            <label className="settings-field">Name this device<input maxLength={50} value={passkeyName} onChange={(event) => onSetPasskeyName(event.target.value)} placeholder="For example, Work laptop" style={styles.input} /></label>
            <button type="submit" disabled={busyKey === 'passkey'} style={styles.button}>{busyKey === 'passkey' ? 'Starting...' : 'Add a passkey'}</button>
          </form>
        </section>
      </Panel>

      <Panel className="settings-panel settings-review-panel" style={{ marginBottom: 18 }}>
        <section id="settings-review" className="settings-section-anchor">
          <div className="settings-section-heading">
            <div><span className="settings-kicker">Needs attention</span><h2>{scope === 'superadmin' ? 'Changes waiting for you' : 'Your pending changes'}</h2><p>{scope === 'superadmin' ? 'Review sensitive changes requested by Admins.' : 'Your changes stay pending until the Super Admin reviews them.'}</p></div>
            <span className={`settings-count-badge ${pendingChanges.length ? 'settings-count-attention' : ''}`}>{pendingChanges.length} {pendingChanges.length === 1 ? 'change' : 'changes'}</span>
          </div>
          {pendingChanges.length ? <div className="settings-change-list">{pendingChanges.map((change) => <article className="settings-change-row" key={change.id}>
            <div className="settings-change-copy"><b>{change.summary}</b><span>{change.kind} - Requested by {change.requestedBy || 'you'}</span>{change.reason && <small>Reason: {change.reason}</small>}</div>
            <div className="settings-actions">{scope === 'superadmin' ? <><button type="button" disabled={busyKey === `change-${change.id}`} onClick={() => onDecidePendingChange(change, 'approve')} style={styles.button}>Approve</button><button type="button" disabled={busyKey === `change-${change.id}`} onClick={() => onDecidePendingChange(change, 'reject')} style={styles.secondaryButton}>Reject</button></> : <button type="button" disabled={busyKey === `change-${change.id}`} onClick={() => onDecidePendingChange(change, 'cancel')} style={styles.secondaryButton}>Cancel request</button>}</div>
          </article>)}</div> : <p className="settings-empty">Nothing needs your review right now.</p>}
        </section>
      </Panel>

      <section id="settings-workspace" className="settings-section-anchor settings-workspace-section">
        <div className="settings-workspace-heading"><div><span className="settings-kicker">Workspace controls</span><h2>Rules and defaults</h2><p>Open a group to review or change its settings. Each update needs a reason for the audit log.</p></div><span className="settings-count-badge">{settings.length} settings</span></div>
        {Object.keys(settingGroups).length ? <div className="settings-groups">{Object.entries(settingGroups).map(([group, groupSettings]) => <section className="settings-group" key={group}>
          <div className="settings-group-heading"><div><h3>{group}</h3><p>{groupDescriptions[group] || `Manage the ${group.toLowerCase()} options used across the workspace.`}</p></div><span>{groupSettings.length}</span></div>
          <div className="settings-group-list">{groupSettings.map((setting) => <details className="settings-item" key={setting.key}>
            <summary><span className="settings-item-title"><b>{setting.description}</b><small>Current: <strong>{setting.value}</strong></small></span><span className="settings-item-kind">{setting.kind === 'YesNo' ? 'On / off' : setting.kind === 'Number' ? 'Number' : 'Text'}</span></summary>
            <form className="settings-edit-form" onSubmit={(event) => { event.preventDefault(); onSaveSetting(setting) }}>
              <div className="settings-edit-grid">
                <label className="settings-field">New value{setting.kind === 'YesNo' ? <select value={reasonByKey[setting.key]?.value ?? setting.value} onChange={(event) => onSettingValue(setting.key, event.target.value)} style={styles.input}><option value="true">Enabled</option><option value="false">Disabled</option></select> : <input value={reasonByKey[setting.key]?.value ?? setting.value} type={setting.kind === 'Number' ? 'number' : 'text'} min={setting.min ?? undefined} max={setting.max ?? undefined} required onChange={(event) => onSettingValue(setting.key, event.target.value)} style={styles.input} />}</label>
                <div className="settings-value-guidance"><b>Current value: {setting.value}</b><span>Default: {setting.defaultValue}</span>{setting.min != null && <span>Allowed: {setting.min} to {setting.max}</span>}</div>
              </div>
              <div className="settings-edit-actions"><label className="settings-field">Reason for change<input required minLength={3} maxLength={500} value={reasonByKey[setting.key]?.reason || ''} onChange={(event) => onSettingReason(setting.key, event.target.value)} placeholder="This is added to the audit log" style={styles.input} /></label><button type="submit" disabled={busyKey === setting.key} style={styles.button}>{busyKey === setting.key ? 'Saving...' : 'Save setting'}</button></div>
            </form>
          </details>)}</div>
        </section>)}</div> : <Panel><p className="settings-empty">No editable settings were returned for this account.</p></Panel>}
      </section>
    </>}
  </div>
}

export default SettingsWorkspace
