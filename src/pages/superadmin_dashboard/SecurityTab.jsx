import Panel from '../../components/Panel.jsx'

function SecurityTab({ loading, roles, approvalRoleEdits, setApprovalRoleEdits, saveRoleApproval, savingRoleApproval }) {
  const visibleRoles = [...new Map(roles.map((role) => [String(role.roleId), role])).values()]

  return <div className="rw-security-page">
    <Panel className="rw-panel rw-security-stages">
      <div className="rw-section-heading">
        <div>
          <h2>Approval security</h2>
          <p>Set passkey checks and availability rules for roles used in approval ladders.</p>
        </div>
      </div>
      {loading ? <p className="rw-empty" role="status">Loading approval roles…</p> : visibleRoles.length ? <div className="rw-security-stage-list">{visibleRoles.map((role) => {
        const id = String(role.roleId)
        const edit = approvalRoleEdits[id] || role
        const fixed = /super\s*admin/i.test(role.role || '')
        const required = fixed || Boolean(edit.requiresPasskey)
        const changed = Boolean(approvalRoleEdits[id])
        return <article className="rw-security-stage" key={id}>
          <div className="rw-security-stage-copy">
            <b>{role.role}</b>
            <small>{role.departmentName} · Approval role</small>
          </div>
          {fixed ? <span className="rw-locked-badge">🔒 Always required</span> : <>
            <div className="rw-bypass-control">
              <span>Require passkey</span>
              <button
                type="button"
                role="switch"
                aria-checked={required}
                aria-label={`Require passkey for ${role.role}`}
                className={`rw-switch${required ? ' is-on' : ''}`}
                onClick={() => setApprovalRoleEdits((current) => ({ ...current, [id]: { ...edit, requiresPasskey: !required } }))}
              ><span /></button>
            </div>
            <div className="rw-bypass-control">
              <span>Can be skipped when unavailable</span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(edit.canBeBypassed)}
                aria-label={`Allow ${role.role} to be bypassed when unavailable`}
                className={`rw-switch${edit.canBeBypassed ? ' is-on' : ''}`}
                onClick={() => setApprovalRoleEdits((current) => ({ ...current, [id]: { ...edit, canBeBypassed: !edit.canBeBypassed } }))}
              ><span /></button>
            </div>
            {changed && <div className="rw-position-save">
              <button type="button" className="rw-secondary" disabled={savingRoleApproval === id} onClick={() => setApprovalRoleEdits((current) => { const next = { ...current }; delete next[id]; return next })}>Cancel</button>
              <button type="button" className="rw-primary" disabled={savingRoleApproval === id} onClick={() => saveRoleApproval(role)}>{savingRoleApproval === id ? 'Saving…' : 'Save'}</button>
            </div>}
          </>}
        </article>
      })}</div> : <p className="rw-empty">Add roles to a department approval ladder to configure their approval security.</p>}
    </Panel>
  </div>
}

export default SecurityTab
