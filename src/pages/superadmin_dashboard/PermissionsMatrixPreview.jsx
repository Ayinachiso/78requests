import { memo, useCallback, useState } from 'react'
import Panel from '../../components/Panel.jsx'
import Icon from '../../components/Icon.jsx'
import '../../styles/permissions-matrix-preview.css'

const permissionNames = {
  finance_access: 'Finance dashboard and payments',
  hr_access: 'People, invitations and account access',
  full_audit: 'Compliance audit access',
  submit_request: 'Make a request',
  view_own_requests: 'Requests page · view my requests',
  upload_receipts: 'Upload receipts',
  report_refund: 'Report refunds',
  view_assigned_requests: 'View assigned requests',
  approve_requests: 'Approve, reject or return',
  final_approval: 'Final approval (Face ID)',
  view_finance_dashboard: 'View finance dashboard',
  process_payments: 'Pay from Bank78',
  reconcile_receipts: 'Reconcile & refunds',
  confirm_refunds: 'Confirm refunds',
  read_all_records: 'View all requests',
  view_audit_logs: 'View audit log',
  manage_users: 'Manage people',
  assign_roles: 'Assign roles',
  configure_workflow: 'Configure workflow',
  manage_settings: 'Manage settings',
  manage_roles: 'Manage roles',
  onboard_users: 'Invite people',
  manage_departments: 'Manage departments',
  confirm_budget: 'Confirm budget',
  fulfil_requests: 'Fulfil requests',
  fulfill_requests: 'Fulfil requests',
}

const permissionDescriptions = {
  finance_access: 'This lets the person open the Finance area and work on the payment tasks their role allows them to handle.',
  view_finance_dashboard: 'This lets the person see the Finance dashboard and review payment work waiting for attention.',
  process_payments: 'This lets the person record a payment for a request that has been approved and is ready to be paid.',
  reconcile_receipts: 'This lets the person check a submitted receipt against the payment and record whether the amounts match.',
  confirm_refunds: 'This lets the person confirm that money owed back to the organisation has been returned.',
  hr_access: 'This lets the person open the People area to manage staff accounts and invitations, according to their other permissions.',
  manage_users: 'This lets the person view and update staff account details, including the access those accounts have.',
  onboard_users: 'This lets the person invite new team members to join the organisation.',
  full_audit: 'This lets the person open the Compliance area and review the compliance information available there.',
  submit_request: 'This lets the person create a request for something they need and send it into the approval process.',
  view_own_requests: 'This lets the person see requests they submitted and check the current status and progress of each one.',
  upload_receipts: 'This lets the person attach a receipt to a request after a payment has been made.',
  report_refund: 'This lets the person tell Finance that some or all of the money from a request needs to be returned.',
  view_assigned_requests: 'This lets the person see requests that have reached their approval stage and are waiting for them to act.',
  approve_requests: 'This lets the person approve a request, reject it, or return it to the requester with a question or an explanation of what needs to change.',
  final_approval: 'This lets the person give the final approval on a request. The system asks them to confirm this action with Face ID or another registered passkey.',
  read_all_records: 'This lets the person view requests across the organisation, including requests they did not submit and that are not assigned to them.',
  view_audit_logs: 'This lets the person read the record of important actions, decisions, and changes to people’s access.',
  assign_roles: 'This lets the person choose or change the role assigned to a team member.',
  configure_workflow: 'This lets the person set up the approval stages and rules that new requests will follow.',
  manage_settings: 'This lets the person change organisation-wide settings, such as account, display, and security rules.',
  manage_roles: 'This lets the person create, update, or remove roles and choose which actions each role is allowed to perform.',
  manage_departments: 'This lets the person create and update departments and manage which department team members belong to.',
  confirm_budget: 'This lets the person confirm that a request fits within the budget available for it.',
  fulfil_requests: 'This lets the person handle the purchasing or delivery steps for a request after it has been approved.',
  fulfill_requests: 'This lets the person handle the purchasing or delivery steps for a request after it has been approved.',
}

function permissionCode(permission) {
  return permission.code || permission.name || ''
}

function permissionLabel(permission) {
  const code = permissionCode(permission)
  return permissionNames[code] || code.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function rolePermissionCodes(role) {
  return (role.permissions || []).map((permission) => typeof permission === 'string' ? permission : permission.code).filter(Boolean)
}

function isFixedRole(role) {
  return role.name?.trim().toLowerCase() === 'super admin'
}

const PermissionInput = memo(function PermissionInput({ role, permission, checked, locked, disabled, mobile, onToggle }) {
  const code = permissionCode(permission)
  const label = permissionLabel(permission)
  const input = <input
    type="checkbox"
    className="pm-checkbox"
    checked={checked}
    disabled={disabled}
    onChange={(event) => onToggle(role, code, event.target.checked)}
    aria-label={`${role.name}: ${label}`}
    title={locked
      ? isFixedRole(role) ? 'The Super Admin role is fixed by the backend.' : 'This permission can only be assigned to the Super Admin role.'
      : permission.description || label}
  />

  return mobile
    ? <label className={`pm-mobile-permission${locked ? ' is-locked' : ''}`}>
      {input}<span>{label}</span><small>{locked ? 'Locked by policy' : checked ? 'Allowed' : 'Not allowed'}</small>
    </label>
    : <td><label className={`pm-cell-control${locked ? ' is-locked' : ''}`}>{input}<span className="pm-checkmark" aria-hidden="true">✓</span></label></td>
})

function PermissionsMatrixPreview({
  roles,
  permissions,
  roleEdits,
  setRoleEdits,
  onSaveRole,
  busyId,
  newRolePermissions,
  setNewRolePermissions,
  onCreateRole,
  onDeleteRole,
  loading,
  departmentPicker,
  departmentSelected,
  canConfigureElevatedPermissions = false,
}) {
  const [createRoleOpen, setCreateRoleOpen] = useState(false)
  const codesFor = (role) => roleEdits[role.id] ?? rolePermissionCodes(role)
  const hasChanges = (role) => {
    if (!Object.prototype.hasOwnProperty.call(roleEdits, role.id)) return false
    const original = rolePermissionCodes(role).slice().sort()
    const edited = roleEdits[role.id].slice().sort()
    return original.length !== edited.length || original.some((code, index) => code !== edited[index])
  }

  const togglePermission = useCallback((role, code, checked) => {
    setRoleEdits((current) => {
      const selected = current[role.id] ?? rolePermissionCodes(role)
      return {
        ...current,
        [role.id]: checked ? [...new Set([...selected, code])] : selected.filter((item) => item !== code),
      }
    })
  }, [setRoleEdits])

  const renderDeleteRoleButton = (role) => !isFixedRole(role) && onDeleteRole && <button
    type="button"
    className="pm-delete-role"
    aria-label={`Delete ${role.name} role`}
    title={hasChanges(role) ? 'Save or cancel permission changes before deleting this role.' : `Delete ${role.name} role`}
    disabled={Boolean(busyId) || hasChanges(role)}
    onClick={() => onDeleteRole(role)}
  ><Icon name="trash" size={19} /></button>

  const renderRoleActions = (role) => hasChanges(role) && <div className="pm-row-actions">
    <button type="button" className="pm-save" disabled={busyId === `role:${role.id}`} onClick={() => onSaveRole(role)}>
      {busyId === `role:${role.id}` ? 'Saving…' : 'Save permissions'}
    </button>
    <button type="button" className="pm-discard" disabled={busyId === `role:${role.id}`} onClick={() => setRoleEdits((current) => {
      const next = { ...current }
      delete next[role.id]
      return next
    })}>Cancel changes</button>
  </div>

  const renderPermissionInput = (role, permission, mobile = false) => {
    const code = permissionCode(permission)
    const checked = codesFor(role).includes(code)
    const isSuperAdminConfigurable = canConfigureElevatedPermissions && ['finance_access', 'hr_access'].includes(code)
    const locked = isFixedRole(role) || Boolean(permission.itOnly) || (permission.superAdminOnly && !isFixedRole(role) && !isSuperAdminConfigurable)
    return <PermissionInput
      key={code}
      role={role}
      permission={permission}
      checked={checked}
      locked={locked}
      disabled={locked || loading}
      mobile={mobile}
      onToggle={togglePermission}
    />
  }

  async function submitNewRole(event) {
    if (await onCreateRole(event)) setCreateRoleOpen(false)
  }

  function cancelCreateRole() {
    if (busyId === 'role:new') return
    setCreateRoleOpen(false)
    setNewRolePermissions([])
  }

  return <div className="pm-preview">
    <Panel className="pm-panel">
      <div className="pm-heading">
        <div>
          <h2>Who can do what</h2>
        </div>
        <div className="pm-heading-actions">{departmentPicker}</div>
      </div>

      {!departmentSelected ? <p className="pm-message">Choose a department to view its roles and permissions.</p> : loading ? <p className="pm-message" role="status">Loading roles and permissions…</p> : !roles.length || !permissions.length
        ? <p className="pm-message">Roles and permissions are not available. Check the API connection and try again.</p>
        : <>
          <div className="pm-desktop-table-wrap" role="region" aria-label="Role permission matrix" tabIndex={0}>
            <table className="pm-table">
              <thead><tr><th scope="col" className="pm-role-column" aria-label="Role" />{permissions.map((permission) => <th scope="col" key={permissionCode(permission)} title={permission.description || permissionLabel(permission)}>{permissionLabel(permission)}</th>)}</tr></thead>
              <tbody>{roles.map((role) => {
                return <tr key={role.id}>
                  <th scope="row" className="pm-role-column">
                    <div className="pm-role-title-row"><div className="pm-role-heading-copy"><span className="pm-role-name">{role.name}</span>{role.isAdminRole && <span className="pm-admin-badge">Admin</span>}</div>{renderDeleteRoleButton(role)}</div>
                    {renderRoleActions(role)}
                  </th>
                  {permissions.map((permission) => renderPermissionInput(role, permission))}
                </tr>
              })}</tbody>
            </table>
          </div>

          <div className="pm-mobile-roles">
            {roles.map((role) => <section className="pm-mobile-role" key={role.id}>
              <div className="pm-mobile-role-heading"><div className="pm-mobile-role-title"><div><h3>{role.name} {role.isAdminRole && <span className="pm-admin-badge">Admin</span>}</h3>{role.description && <p>{role.description}</p>}</div>{renderDeleteRoleButton(role)}</div><span className="pm-count">{codesFor(role).length} allowed</span></div>
              {isFixedRole(role) && <p className="pm-fixed-note">The Super Admin role is fixed by the backend.</p>}
              <div className="pm-mobile-permissions">{permissions.map((permission) => renderPermissionInput(role, permission, true))}</div>
              {renderRoleActions(role)}
            </section>)}
          </div>
        </>}
      <button
        type="button"
        className="pm-create-role-toggle"
        aria-expanded={createRoleOpen}
        aria-controls="pm-create-role-form"
        disabled={busyId === 'role:new'}
        onClick={() => createRoleOpen ? cancelCreateRole() : setCreateRoleOpen(true)}
      >
        <span aria-hidden="true">{createRoleOpen ? '×' : '+'}</span>
        {createRoleOpen ? 'Close role form' : 'Create a new role'}
      </button>
      {createRoleOpen && <section className="pm-create-form-panel" id="pm-create-role-form" aria-label="Create a new role">
        <div className="pm-create-form-heading"><div><h3>Create a new role</h3><p>Name it, then choose exactly what this role can do.</p></div></div>
        <form onSubmit={submitNewRole} className="pm-create-form">
          <label className="pm-field">Role name<input name="name" required minLength={2} maxLength={60} placeholder="e.g. Procurement Lead" /></label>
          <label className="pm-field">Description (optional)<input name="description" maxLength={300} placeholder="What is this role for?" /></label>
          <fieldset className="pm-permission-picker">
            <legend>What can this role do?</legend>
            {permissions.filter((permission) => (!permission.superAdminOnly || (canConfigureElevatedPermissions && ['finance_access', 'hr_access'].includes(permissionCode(permission)))) && !permission.itOnly).map((permission) => {
              const code = permissionCode(permission)
              const selected = newRolePermissions.includes(code)
              return <label className={`pm-permission-chip${selected ? ' is-selected' : ''}`} key={code}>
                <input type="checkbox" checked={selected} onChange={(event) => setNewRolePermissions((current) => event.target.checked ? [...new Set([...current, code])] : current.filter((item) => item !== code))} />
                <span>{permissionLabel(permission)}</span>
              </label>
            })}
          </fieldset>
          <label className="pm-field">Reason for the audit log<input name="reason" required minLength={3} maxLength={500} placeholder="Why is this role needed?" /></label>
          <div className="pm-create-form-actions">
            <button type="button" className="pm-secondary" onClick={cancelCreateRole} disabled={busyId === 'role:new'}>Cancel</button>
            <button type="submit" className="pm-save pm-add-role" disabled={busyId === 'role:new' || !newRolePermissions.length}>
              {busyId === 'role:new' ? 'Creating…' : 'Create role'}
            </button>
          </div>
        </form>
      </section>}
          <p className="pm-footnote">The Super Admin role, IT-managed permissions and Super Admin-only access switches are locked.</p>
    </Panel>

    <Panel className="pm-panel pm-platform-permissions">
      <div className="pm-platform-heading"><h2>Permissions on the platform</h2><p>Open a permission to see what it lets someone do. The list of permissions is set by the system.</p></div>
      <div className="pm-platform-permission-list">
        {permissions.map((permission) => {
          const code = permissionCode(permission)
          const grantedTo = roles.filter((role) => codesFor(role).includes(code)).map((role) => role.name)
          return <details className="pm-platform-permission" key={code}>
            <summary><span><b>{permissionLabel(permission)}</b><small>{grantedTo.length ? `Available to ${grantedTo.join(', ')}` : 'Not assigned to a role yet'}</small></span><i aria-hidden="true" /></summary>
            <p>{permissionDescriptions[code] || permission.description || 'This permission gives access to the related feature or action in the workspace.'}</p>
          </details>
        })}
      </div>
    </Panel>
  </div>
}

export default PermissionsMatrixPreview
