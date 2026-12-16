import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import Avatar from '../../components/Avatar.jsx'
import SearchField from '../../components/SearchField.jsx'
import FilterChip from '../../components/FilterChip.jsx'
import Icon from '../../components/Icon.jsx'
import BulkInviteDialog from './BulkInviteDialog.jsx'
import InviteTeamMemberDialog from './InviteTeamMemberDialog.jsx'
import '../../styles/users-access.css'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'
import { isLikelyAdminRoleName, isPeopleOperationsDepartment } from '../../utils/managedRoles.js'

const filters = ['All', 'Active', 'Invited', 'Suspended', 'Deactivated']
const pageSize = 20
const emptyPeople = []

function UsersPage({ scope = 'superadmin', currentUser }) {
  const [filter, setFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [remotePeople, setRemotePeople] = useState([])
  const [remoteTotalCount, setRemoteTotalCount] = useState(0)
  const [statusCounts, setStatusCounts] = useState({ everyone: null, active: null, created: null, invited: null, suspended: null })
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [bulkInviteOpen, setBulkInviteOpen] = useState(false)
  const [departments, setDepartments] = useState([])
  const [managedPerson, setManagedPerson] = useState(null)
  const [managedForm, setManagedForm] = useState(null)
  const [managedRole, setManagedRole] = useState(null)
  const [personPermissions, setPersonPermissions] = useState([])
  const [permissionLoadError, setPermissionLoadError] = useState('')
  const [permissionReason, setPermissionReason] = useState('')
  const [availableRoles, setAvailableRoles] = useState([])
  const [reportingPeople, setReportingPeople] = useState([])
  const [selectedRole, setSelectedRole] = useState('')
  const [limitRoleToDepartment, setLimitRoleToDepartment] = useState(false)
  const [manageReason, setManageReason] = useState('')
  const [manageBusy, setManageBusy] = useState(false)
  const [deactivationReview, setDeactivationReview] = useState(false)
  const [leaverWarnings, setLeaverWarnings] = useState([])
  const manageDialogRef = useDialogAccessibility({ open: Boolean(managedPerson), onEscape: () => { if (!manageBusy) setManagedPerson(null) } })

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    managementApi.listUsers({ search: query.trim() || undefined, status: filter === 'All' ? undefined : filter, page, pageSize })
      .then((result) => {
        if (!active) return
        setError('')
        setRemotePeople(result.items || [])
        setRemoteTotalCount(result.totalCount || 0)
      })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load users.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filter, page, query, refreshKey])

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    Promise.allSettled([
      managementApi.listUsers({ page: 1, pageSize: 1 }),
      ...['Active', 'Created', 'Invited', 'Suspended'].map((status) => managementApi.listUsers({ status, page: 1, pageSize: 1 })),
    ]).then(([everyone, activeResult, createdResult, invitedResult, suspendedResult]) => {
      if (!active) return
      const count = (result) => result.status === 'fulfilled' ? result.value?.totalCount ?? result.value?.items?.length ?? 0 : null
      setStatusCounts({ everyone: count(everyone), active: count(activeResult), created: count(createdResult), invited: count(invitedResult), suspended: count(suspendedResult) })
    })
    return () => { active = false }
  }, [refreshKey])

  const people = isApiConfigured() ? remotePeople : emptyPeople
  const totalCount = isApiConfigured() ? remoteTotalCount : 0
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const visiblePeople = useMemo(() => people.map((person) => ({
    ...person,
    name: person.fullName || person.name,
    role: Array.isArray(person.roles) ? person.roles.join(', ') : person.role,
    lastSeen: person.lastLoginAt ? new Date(person.lastLoginAt).toLocaleString() : person.lastSeen || '—',
  })), [people])
  const managedRoleName = managedRole?.name || managedPerson?.role?.name || managedPerson?.role || ''
  const managedDepartmentName = managedPerson?.department || managedPerson?.departmentName || ''
  const managedComplianceRole = /compliance|auditor/i.test(managedRoleName) || /compliance/i.test(managedDepartmentName)
  const managedAdminRole = isLikelyAdminRoleName(managedRoleName)
  const managedSelf = String(managedPerson?.id || '') === String(currentUser?.id || '')
  const isHrManager = scope !== 'superadmin' && currentUser?.permissions?.includes('hr_access')
  const managedInPeopleOperations = isPeopleOperationsDepartment(managedDepartmentName)
  const managedHrProtectedAccount = isHrManager && managedInPeopleOperations && managedRoleName.trim().toLowerCase() !== 'employee'
  const canEditManagedProfile = scope === 'superadmin'
    ? !managedSelf && !managedComplianceRole
    : !managedSelf && !managedAdminRole && !managedHrProtectedAccount
  const canChangeManagedRole = !managedSelf && !managedComplianceRole && !managedHrProtectedAccount
    && !(isHrManager && managedInPeopleOperations)
    && (scope === 'superadmin' || !managedAdminRole)
  const canChangeManagedStatus = !managedSelf && !managedComplianceRole && !managedHrProtectedAccount
    && (scope === 'superadmin' || !managedAdminRole)
  const managedDepartmentOptions = departments.filter((department) => {
    if (!isHrManager) return true
    if (managedInPeopleOperations) return String(department.id) === String(managedPerson?.departmentId)
    return !isPeopleOperationsDepartment(department.name)
  })
  function changeFilter(value) {
    setFilter(value)
    setPage(1)
  }

  async function resendInvitation(person) {
    setError('')
    setNotice('')
    try {
      const result = await managementApi.resendInvitation(person.id)
      setNotice(result.emailSent ? `A new invitation was sent to ${result.email}.` : 'A new invitation link was created, but the email could not be sent.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setError(requestError.message || 'Could not resend the invitation.')
    }
  }

  async function remindInvitation(person) {
    setError('')
    setNotice('')
    try {
      const result = await managementApi.remindInvitation(person.id)
      setNotice(result.emailSent ? `A reminder was sent to ${result.email}. Their current invitation link still works.` : `The reminder could not be emailed to ${result.email}.`)
    } catch (requestError) {
      const code = requestError?.code || requestError?.details?.code
      setError(code === 'NoWorkingInvitation'
        ? 'This invitation link has expired. Create a new invitation link for this person.'
        : requestError.message || 'Could not send the invitation reminder.')
    }
  }

  async function openManage(person) {
    setError(''); setNotice(''); setPermissionLoadError(''); setPersonPermissions([]); setPermissionReason(''); setManagedPerson({ ...person, _loading: true })
    try {
      const [detail, roleResult, departmentResult, peopleResult] = await Promise.all([
        managementApi.getUser(person.id), managementApi.listRoleOptions(), managementApi.listDepartments(), managementApi.listUsers({ status: 'Active', page: 1, pageSize: 100 }),
      ])
      setManagedPerson(detail)
      setManagedForm({ fullName: detail.fullName, departmentId: detail.departmentId, reportsToId: detail.reportsToId || '' })
      setManagedRole(detail.role || null)
      setAvailableRoles((roleResult?.items || roleResult || []).filter((role) => !/compliance|auditor/i.test(role.name || '') && (scope === 'superadmin' || !isLikelyAdminRoleName(role.name))))
      setDepartments(departmentResult || [])
      setReportingPeople(peopleResult?.items || [])
      setSelectedRole(detail.role?.roleId || '')
      setLimitRoleToDepartment(Boolean(detail.role?.departmentId))
      setManageReason('')
      setDeactivationReview(false)
      setLeaverWarnings([])
      const departmentName = detail.department?.name || detail.department || detail.departmentName || person.department || ''
      const targetRoleName = detail.role?.name || detail.role || person.role || ''
      const canManagePermissions = scope === 'superadmin'
        && String(detail.id) !== String(currentUser?.id)
        && !/compliance/i.test(String(departmentName))
        && !/super\s*admin/i.test(String(targetRoleName))
      if (canManagePermissions) {
        try {
          const permissionResult = await managementApi.getUserPermissions(detail.id)
          setPersonPermissions(Array.isArray(permissionResult) ? permissionResult : permissionResult?.items || permissionResult?.permissions || [])
        } catch (permissionError) {
          setPermissionLoadError(permissionError.message || 'Individual access controls could not be loaded.')
        }
      }
    } catch (requestError) {
      setManagedPerson(null)
      setError(requestError.message || 'Could not load this user.')
    }
  }

  async function changePersonPermission(permission, isOn) {
    if (!managedPerson || permissionReason.trim().length < 3) {
      setError('Add a reason of at least 3 characters before changing access.')
      return
    }
    setManageBusy(true); setError(''); setNotice('')
    try {
      const updated = await passkeyApi.runProtectedAction('ChangeRoleAccess', managedPerson.id, (confirmation) => managementApi.setUserPermission(
        managedPerson.id,
        permission.code,
        { isOn, reason: permissionReason.trim() },
        confirmation,
      ))
      setPersonPermissions(Array.isArray(updated) ? updated : updated?.items || updated?.permissions || [])
      setPermissionReason('')
      setNotice(isOn === null ? `${permission.description} now follows the role and department default.` : `${permission.description} ${isOn ? 'enabled' : 'disabled'} for ${managedPerson.fullName || managedPerson.name}.`)
    } catch (requestError) {
      setError(requestError.message || 'This access change could not be saved.')
    } finally { setManageBusy(false) }
  }

  async function saveProfile(event) {
    event.preventDefault()
    if (!managedPerson || !managedForm) return
    setManageBusy(true); setError(''); setNotice('')
    try {
      const updated = await managementApi.updateUser(managedPerson.id, {
        fullName: managedForm.fullName.trim(),
        departmentId: managedForm.departmentId,
        reportsToId: managedForm.reportsToId || null,
      })
      setManagedPerson(updated)
      setNotice('User profile updated.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) { setError(requestError.message || 'Could not update this user.') }
    finally { setManageBusy(false) }
  }

  async function assignRole(event) {
    event.preventDefault()
    if (!managedPerson || !selectedRole) return
    setManageBusy(true); setError(''); setNotice('')
    try {
      const updated = await passkeyApi.runProtectedAction('ChangeAdminAccount', managedPerson.id, (confirmation) => managementApi.updateUserRole(managedPerson.id, { roleId: selectedRole, limitToDepartment: limitRoleToDepartment }, confirmation))
      setManagedRole(updated)
      setNotice('Role updated.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) { setError(requestError.message || 'Could not update this role.') }
    finally { setManageBusy(false) }
  }

  async function changeStatus(actionName) {
    if (!managedPerson || manageReason.trim().length < 3) { setError('Enter a reason of at least 3 characters for the audit log.'); return }
    setManageBusy(true); setError(''); setNotice('')
    try {
      if (actionName === 'deactivate' && !deactivationReview) {
        const warnings = await managementApi.getUserLeaverCheck(managedPerson.id)
        setLeaverWarnings(Array.isArray(warnings) ? warnings : warnings?.warnings || warnings?.items || [])
        setDeactivationReview(true)
        return
      }
      const method = { suspend: managementApi.suspendUser, reactivate: managementApi.reactivateUser, deactivate: managementApi.deactivateUser }[actionName]
      if (actionName === 'deactivate') await passkeyApi.runProtectedAction('ChangeAdminAccount', managedPerson.id, (confirmation) => method(managedPerson.id, manageReason.trim(), leaverWarnings.length > 0, confirmation))
      else await passkeyApi.runProtectedAction('ChangeAdminAccount', managedPerson.id, (confirmation) => method(managedPerson.id, manageReason.trim(), confirmation))
      setNotice(`User ${actionName}d.`)
      setManagedPerson(null)
      setRefreshKey((key) => key + 1)
    } catch (requestError) { setError(requestError.message || `Could not ${actionName} this user.`) }
    finally { setManageBusy(false) }
  }

  return (
    <>
      <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} />
      <FeedbackToast message={error} type="error" onClose={() => setError('')} />
      {scope === 'superadmin' ? <div className="users-access">
        <PageHeader title="Users & access" description="Create people, give each person one role, and manage account access and sign-in security." />
        <div className="users-access-stats">
          {[
            { label: 'Everyone', value: statusCounts.everyone, icon: 'users', selected: filter === 'All', onClick: () => changeFilter('All') },
            { label: 'Active', value: statusCounts.active, icon: 'check', selected: filter === 'Active', onClick: () => changeFilter('Active') },
            { label: 'Waiting to join', value: statusCounts.created === null || statusCounts.invited === null ? null : statusCounts.created + statusCounts.invited, icon: 'send', selected: filter === 'Invited', onClick: () => changeFilter('Invited') },
            { label: 'Suspended', value: statusCounts.suspended, icon: 'lock', selected: filter === 'Suspended', onClick: () => changeFilter('Suspended') },
          ].map((item) => <button key={item.label} type="button" onClick={item.onClick} className={`users-access-stat${item.selected ? ' is-selected' : ''}`}>
            <span className="users-access-stat-icon"><Icon name={item.icon} size={22} /></span><span className="users-access-stat-label">{item.label}</span><strong>{loading && item.value === null ? '—' : item.value ?? '—'}</strong>
          </button>)}
        </div>
        <Panel className="users-access-list-panel">
          <div className="users-access-toolbar">
            <SearchField value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search name, email or role" label="Search name, email or role" />
            <div className="users-access-filter-wrap">
              <button type="button" className="users-access-filter-button" aria-expanded={filterOpen} aria-controls="users-access-filter-options" onClick={() => setFilterOpen((open) => !open)}><Icon name="filter" size={18} />Filter{filter !== 'All' ? <span className="users-access-filter-count">1</span> : null}</button>
              {filterOpen && <div id="users-access-filter-options" className="users-access-filter-options" role="group" aria-label="Filter users by status">{filters.map((item) => <FilterChip key={item} selected={filter === item} onClick={() => { changeFilter(item); setFilterOpen(false) }}>{item === 'Invited' ? 'Waiting to join' : item}</FilterChip>)}</div>}
            </div>
            <button type="button" className="users-access-primary" onClick={() => { setError(''); setNotice(''); setInviteOpen(true) }}><Icon name="plus" size={19} />Invite team member</button>
            <button type="button" className="users-access-upload" onClick={() => { setError(''); setNotice(''); setBulkInviteOpen(true) }}><Icon name="upload" size={18} />Bulk upload</button>
          </div>
          <div className="users-access-list">
            {visiblePeople.map((person, index) => <div key={person.id} className="users-access-row-wrap">
              <button type="button" className="users-access-row" onClick={() => openManage(person)} aria-label={`Manage ${person.name || person.email}`} disabled={!isApiConfigured()}>
                <span className="users-access-person"><Avatar name={person.name} color={['var(--mint)', 'var(--status-lavender-bg)', 'var(--status-warn-bg)', 'var(--status-info-bg)'][index % 4]} /><span><b>{person.name}</b><small>{person.email}</small></span></span>
                <span className="users-access-role"><b>{person.role || person.roles?.join(', ') || '—'}</b><small>{person.department || '—'}</small></span>
                <span className="users-access-status"><StatusBadge>{person.status}</StatusBadge></span>
              </button>
              {person.status === 'Invited' && isApiConfigured() && <div className="users-access-invite-actions"><button type="button" className="users-access-resend" onClick={() => resendInvitation(person)}>Create new invitation link</button><button type="button" className="users-access-resend" onClick={() => remindInvitation(person)}>Send reminder</button></div>}
            </div>)}
            {!loading && !visiblePeople.length && <p className="users-access-empty">{error ? 'Users could not be loaded.' : 'No people match that search. Try another name or filter.'}</p>}
            {loading && <p role="status" className="users-access-empty">Loading users…</p>}
          </div>
          {totalPages > 1 && <div className="users-access-pagination"><span>Showing {visiblePeople.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalCount)} of {totalCount} people</span><div><span>Page {page} of {totalPages}</span><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Previous page">‹</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} aria-label="Next page">›</button></div></div>}
        </Panel>
      </div> : <>
        <PageHeader title="People & access" description="Manage staff profiles, roles and sign-in security. HR access can invite ordinary team members." />
        <div className="users-access-admin-toolbar"><SearchField value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search name or email" label="Search people" /><div className="users-access-admin-filters">{filters.map((item) => <FilterChip key={item} selected={filter === item} onClick={() => changeFilter(item)}>{item}</FilterChip>)}</div><button type="button" className="users-access-primary" onClick={() => { setError(''); setNotice(''); setInviteOpen(true) }}><Icon name="plus" size={18} />Invite team member</button><button type="button" className="users-access-upload" onClick={() => { setError(''); setNotice(''); setBulkInviteOpen(true) }}><Icon name="upload" size={17} />Bulk upload</button></div>
        <Panel style={{ padding: '4px 16px' }}>
          <div className="dashboard-table-scroll"><table style={styles.table}><colgroup><col style={{ width: '25%' }} /><col style={{ width: '14%' }} /><col style={{ width: '15%' }} /><col style={{ width: '12%' }} /><col style={{ width: '18%' }} /><col style={{ width: '16%' }} /></colgroup><thead><tr><th style={styles.th}>Person</th><th className="dashboard-hide-mobile" style={styles.th}>Role</th><th className="dashboard-hide-mobile" style={styles.th}>Department</th><th style={styles.th}>Status</th><th className="dashboard-hide-mobile" style={styles.th}>Last active</th><th style={styles.th}><span className="dashboard-hide-mobile">Actions</span></th></tr></thead><tbody>
            {visiblePeople.map((person, index) => <tr key={person.id}><td style={styles.td}><div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 180 }}><Avatar name={person.name} color={['var(--mint)', 'var(--status-lavender-bg)', 'var(--status-warn-bg)', 'var(--status-info-bg)'][index % 4]} /><div><b style={{ display: 'block', fontSize: 12 }}>{person.name}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{person.email}</span></div></div></td><td className="dashboard-hide-mobile" style={styles.td}>{person.role || person.roles?.join(', ') || '—'}</td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)' }}>{person.department}</td><td style={styles.td}><StatusBadge>{person.status}</StatusBadge></td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{person.lastSeen}</td><td style={styles.td}><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{person.status === 'Invited' && isApiConfigured() && <><button type="button" onClick={() => resendInvitation(person)} style={{ ...styles.secondaryButton, minHeight: 33, padding: '0 10px', fontSize: 11 }}>New link</button><button type="button" onClick={() => remindInvitation(person)} style={{ ...styles.secondaryButton, minHeight: 33, padding: '0 10px', fontSize: 11 }}>Send reminder</button></>}{isApiConfigured() && <button type="button" onClick={() => openManage(person)} style={{ ...styles.secondaryButton, minHeight: 33, padding: '0 10px', fontSize: 11 }}>Manage</button>}</div></td></tr>)}
          </tbody></table></div>
          {!loading && !visiblePeople.length && <p style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>{error ? 'Users could not be loaded.' : 'No people match that search. Try another name or filter.'}</p>}
          {loading && <p role="status" style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>Loading users…</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '13px 10px', color: 'var(--muted)', fontSize: 11 }}><span>Showing {visiblePeople.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalCount)} of {totalCount} people</span><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span>Page {page} of {totalPages}</span><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Previous page" style={{ ...styles.secondaryButton, minHeight: 32, padding: '0 9px' }}>‹</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} aria-label="Next page" style={{ ...styles.secondaryButton, minHeight: 32, padding: '0 9px' }}>›</button></div></div>
        </Panel>
      </>}

      {managedPerson && <div className="workspace-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !manageBusy) setManagedPerson(null) }}>
        <section ref={manageDialogRef} tabIndex={-1} className="workspace-modal-panel" role="dialog" aria-modal="true" aria-labelledby="manage-user-title" style={{ width: 'min(100%, 600px)' }}>
          <header><div><h2 id="manage-user-title">Manage team member</h2><p style={{ margin: '5px 0 0', color: 'var(--muted)', fontSize: 12 }}>{managedPerson.email}</p></div><button type="button" aria-label="Close user management" disabled={manageBusy} onClick={() => setManagedPerson(null)} style={{ ...styles.secondaryButton, width: 38, minHeight: 38, padding: 0, fontSize: 20 }}>×</button></header>
          {managedPerson._loading || !managedForm ? <p role="status" style={{ color: 'var(--muted)', fontSize: 13 }}>Loading user details…</p> : <>
            {canEditManagedProfile ? <form onSubmit={saveProfile} style={{ display: 'grid', gap: 11 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Full name<input required minLength={2} maxLength={150} value={managedForm.fullName} onChange={(event) => setManagedForm({ ...managedForm, fullName: event.target.value })} style={styles.input} /></label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Department<select required disabled={isHrManager && managedDepartmentOptions.length === 1} value={managedForm.departmentId} onChange={(event) => setManagedForm({ ...managedForm, departmentId: event.target.value })} style={styles.input}>{managedDepartmentOptions.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
              </div>
              {isHrManager && <p role="status" style={{ margin: '-3px 0 0', padding: '10px 12px', borderRadius: 12, background: 'var(--mint-soft)', color: 'var(--muted)', fontSize: 11, lineHeight: 1.5 }}>Only the Super Admin can move people into or out of People Operations. Other profile details can still be updated here.</p>}
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Reports to<select value={managedForm.reportsToId} onChange={(event) => setManagedForm({ ...managedForm, reportsToId: event.target.value })} style={styles.input}><option value="">No line manager</option>{reportingPeople.filter((manager) => manager.id !== managedPerson.id).map((manager) => <option key={manager.id} value={manager.id}>{manager.fullName} · {manager.department}</option>)}</select></label>
              <button type="submit" disabled={manageBusy} style={styles.button}>{manageBusy ? 'Saving…' : 'Save profile'}</button>
            </form> : <p className="users-access-empty">{managedComplianceRole ? 'Compliance account details are managed by IT.' : managedSelf ? 'You cannot change your own profile from this screen.' : managedHrProtectedAccount ? 'This People Operations approver has HR access. Their account is managed by the Super Admin.' : 'This account is managed by the Super Admin.'}</p>}
            {isHrManager && managedInPeopleOperations && !managedHrProtectedAccount && <p role="status" style={{ margin: '12px 0 0', padding: '10px 12px', borderRadius: 12, background: 'var(--mint-soft)', color: 'var(--muted)', fontSize: 11, lineHeight: 1.5 }}>Only the Super Admin can change roles in People Operations.</p>}
            {scope === 'superadmin' && !managedSelf && !managedComplianceRole && <section style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid var(--line-soft)' }}>
              <div style={{ marginBottom: 10 }}><h3 style={{ margin: '0 0 5px', fontSize: 14 }}>Individual access</h3><p style={{ margin: 0, color: 'var(--muted)', fontSize: 11, lineHeight: 1.5 }}>Turn a permission on or off for this person. Choose “Use role default” to remove the personal override.</p></div>
              <label style={{ display: 'grid', gap: 5, marginBottom: 10, fontSize: 11, fontWeight: 650 }}>Reason (recorded in the audit log)<input minLength={3} maxLength={500} value={permissionReason} onChange={(event) => setPermissionReason(event.target.value)} style={styles.input} /></label>
              {permissionLoadError ? <p role="alert" style={{ color: 'var(--error-text)', fontSize: 11 }}>{permissionLoadError}</p> : personPermissions.length ? <div style={{ display: 'grid', gap: 7 }}>
                {personPermissions.filter((permission) => permission.code !== 'full_audit').map((permission) => <div key={permission.code} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: 10, padding: '10px 11px', border: '1px solid var(--line-soft)', borderRadius: 14, background: 'var(--surface-muted)' }}>
                  <span style={{ display: 'grid', gap: 3, minWidth: 0 }}><b style={{ fontSize: 11 }}>{permission.description}</b><small style={{ color: 'var(--muted)', fontSize: 10 }}>{permission.personal === null ? `Role default${permission.fromRole ? ' · granted' : ''}` : `Personal override · ${permission.personal ? 'on' : 'off'}`}</small></span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><button type="button" role="switch" aria-checked={Boolean(permission.has)} aria-label={`${permission.has ? 'Disable' : 'Enable'} ${permission.description}`} disabled={manageBusy || permissionReason.trim().length < 3} onClick={() => changePersonPermission(permission, !permission.has)} style={{ ...styles.secondaryButton, minHeight: 34, padding: '0 11px', background: permission.has ? 'var(--mint-soft)' : 'var(--surface)', color: permission.has ? 'var(--teal)' : 'var(--muted)' }}>{permission.has ? 'On' : 'Off'}</button>{permission.personal !== null && <button type="button" disabled={manageBusy || permissionReason.trim().length < 3} onClick={() => changePersonPermission(permission, null)} style={{ ...styles.secondaryButton, minHeight: 34, padding: '0 9px', fontSize: 10 }}>Use role default</button>}</span>
                </div>)}
              </div> : <p role="status" style={{ color: 'var(--muted)', fontSize: 11 }}>Loading permissions…</p>}
            </section>}
            {canChangeManagedRole && <div style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid var(--line-soft)' }}><h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Single role</h3><p style={{ margin: '0 0 8px', color: 'var(--muted)', fontSize: 12 }}>Current role: <b style={{ color: 'var(--ink)' }}>{managedRole?.name || 'Employee'}</b>{managedRole?.departmentName ? ` · ${managedRole.departmentName}` : ''}</p>
              <form onSubmit={assignRole} style={{ display: 'grid', gridTemplateColumns: 'minmax(140px,1fr) auto auto', alignItems: 'center', gap: 8, marginTop: 10 }}><select aria-label="Choose role" value={selectedRole} onChange={(event) => { setSelectedRole(event.target.value); setLimitRoleToDepartment(false) }} style={styles.input}><option value="">Choose role</option>{availableRoles.filter((role) => !role.name?.toLowerCase().includes('super admin') && (scope === 'superadmin' || !isLikelyAdminRoleName(role.name))).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select><label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--muted)' }}><input type="checkbox" checked={limitRoleToDepartment} onChange={(event) => setLimitRoleToDepartment(event.target.checked)} />Department scope</label><button type="submit" disabled={manageBusy || !selectedRole || String(selectedRole) === String(managedRole?.roleId)} style={{ ...styles.secondaryButton, minHeight: 38 }}>Update role</button></form>
            </div>}
            {canChangeManagedStatus && managedPerson.status !== 'Deactivated' && <div style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid var(--line-soft)' }}><h3 style={{ margin: '0 0 7px', fontSize: 14 }}>Account status · {managedPerson.status}</h3><label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Reason (recorded in audit log)<input minLength={3} maxLength={500} value={manageReason} onChange={(event) => setManageReason(event.target.value)} style={styles.input} /></label>{deactivationReview && <div style={{ marginTop: 10, padding: 13, borderRadius: 14, background: leaverWarnings.length ? 'var(--status-warn-bg)' : 'var(--mint-soft)', color: leaverWarnings.length ? 'var(--status-warn-fg)' : 'var(--teal)' }}><b>{leaverWarnings.length ? 'Review before deactivation' : 'No approval or finance coverage issues found'}</b>{leaverWarnings.map((warning) => <p key={warning.code} style={{ margin: '6px 0 0', fontSize: 12 }}>{warning.message}</p>)}</div>}<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 9 }}>{managedPerson.status === 'Active' && <button type="button" disabled={manageBusy} onClick={() => changeStatus('suspend')} style={styles.secondaryButton}>Suspend</button>}{managedPerson.status === 'Suspended' && <button type="button" disabled={manageBusy} onClick={() => changeStatus('reactivate')} style={styles.secondaryButton}>Reactivate</button>}{['Active', 'Suspended'].includes(managedPerson.status) && <button type="button" disabled={manageBusy} onClick={() => changeStatus('deactivate')} style={{ ...styles.secondaryButton, color: 'var(--error-text)' }}>{deactivationReview ? 'Confirm deactivation' : 'Review deactivation'}</button>}{deactivationReview && <button type="button" disabled={manageBusy} onClick={() => { setDeactivationReview(false); setLeaverWarnings([]) }} style={styles.secondaryButton}>Cancel</button>}</div></div>}
          </>}
        </section>
      </div>}

      {inviteOpen && <InviteTeamMemberDialog
        scope={scope}
        onClose={() => setInviteOpen(false)}
        onBulkUpload={() => { setInviteOpen(false); setBulkInviteOpen(true) }}
        onComplete={(result) => {
          setNotice(result.emailSent ? `Invitation sent to ${result.email}.` : `The account was created, but the email could not be sent. Use Resend invitation after email is configured.`)
          setInviteOpen(false)
          setFilter('All')
          setPage(1)
          setRefreshKey((key) => key + 1)
        }}
      />}
      {bulkInviteOpen && <BulkInviteDialog scope={scope} onClose={() => setBulkInviteOpen(false)} onComplete={(result) => { setNotice(`${result.invited || 0} people invited from the CSV.`); setRefreshKey((key) => key + 1) }} />}
    </>
  )
}

export default UsersPage
