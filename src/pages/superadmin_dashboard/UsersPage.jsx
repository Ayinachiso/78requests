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
import { managedRolesFrom } from '../../utils/managedRoles.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'

const filters = ['All', 'Active', 'Invited', 'Suspended', 'Deactivated']
const pageSize = 20

function UsersPage({ scope = 'superadmin' }) {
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
  const [positions, setPositions] = useState([])
  const [managedPerson, setManagedPerson] = useState(null)
  const [managedForm, setManagedForm] = useState(null)
  const [managedRoles, setManagedRoles] = useState([])
  const [availableRoles, setAvailableRoles] = useState([])
  const [reportingPeople, setReportingPeople] = useState([])
  const [selectedRole, setSelectedRole] = useState('')
  const [limitRoleToDepartment, setLimitRoleToDepartment] = useState(false)
  const [manageReason, setManageReason] = useState('')
  const [manageBusy, setManageBusy] = useState(false)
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

  const people = isApiConfigured() ? remotePeople : []
  const totalCount = isApiConfigured() ? remoteTotalCount : 0
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const visiblePeople = useMemo(() => people.map((person) => ({
    ...person,
    name: person.fullName || person.name,
    role: Array.isArray(person.roles) ? person.roles.join(', ') : person.role,
    lastSeen: person.lastLoginAt ? new Date(person.lastLoginAt).toLocaleString() : person.lastSeen || '—',
  })), [people])
  const selectedRoleInfo = availableRoles.find((role) => role.id === selectedRole)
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

  async function openManage(person) {
    setError(''); setNotice(''); setManagedPerson({ ...person, _loading: true })
    try {
      const [detail, roleResult, departmentResult, positionResult, peopleResult] = await Promise.all([
        managementApi.getUser(person.id), managementApi.listRoles(), managementApi.listDepartments(), managementApi.listPositions(), managementApi.listUsers({ status: 'Active', page: 1, pageSize: 100 }),
      ])
      setManagedPerson(detail)
      setManagedForm({ fullName: detail.fullName, departmentId: detail.departmentId, positionId: detail.positionId || '', reportsToId: detail.reportsToId || '' })
      setManagedRoles(detail.roles || [])
      setAvailableRoles(managedRolesFrom(roleResult))
      setDepartments(departmentResult || [])
      setPositions(positionResult || [])
      setReportingPeople(peopleResult?.items || [])
      setSelectedRole('')
      setManageReason('')
    } catch (requestError) {
      setManagedPerson(null)
      setError(requestError.message || 'Could not load this user.')
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    if (!managedPerson || !managedForm) return
    setManageBusy(true); setError(''); setNotice('')
    try {
      const updated = await managementApi.updateUser(managedPerson.id, {
        fullName: managedForm.fullName.trim(),
        departmentId: managedForm.departmentId,
        positionId: managedForm.positionId || null,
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
      const updated = await managementApi.assignUserRole(managedPerson.id, { roleId: selectedRole, limitToDepartment: limitRoleToDepartment })
      setManagedRoles(updated || [])
      setSelectedRole('')
      setNotice('Role assignment updated.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) { setError(requestError.message || 'Could not assign this role.') }
    finally { setManageBusy(false) }
  }

  async function removeRole(roleId) {
    if (!managedPerson) return
    setManageBusy(true); setError(''); setNotice('')
    try {
      await managementApi.removeUserRole(managedPerson.id, roleId)
      setManagedRoles((current) => current.filter((role) => role.roleId !== roleId))
      setNotice('Role removed.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) { setError(requestError.message || 'Could not remove this role.') }
    finally { setManageBusy(false) }
  }

  async function changeStatus(actionName) {
    if (!managedPerson || manageReason.trim().length < 3) { setError('Enter a reason of at least 3 characters for the audit log.'); return }
    setManageBusy(true); setError(''); setNotice('')
    try {
      const method = { suspend: managementApi.suspendUser, reactivate: managementApi.reactivateUser, deactivate: managementApi.deactivateUser }[actionName]
      await method(managedPerson.id, manageReason.trim())
      setNotice(`User ${actionName}d.`)
      setManagedPerson(null)
      setRefreshKey((key) => key + 1)
    } catch (requestError) { setError(requestError.message || `Could not ${actionName} this user.`) }
    finally { setManageBusy(false) }
  }

  return (
    <>
      {scope === 'superadmin' ? <div className="users-access">
        <PageHeader title="Users & access" description="Create people, give them a role, send the invitation, and pause or remove access when needed." />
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
          {notice && <p role="status" className="users-access-notice">{notice}</p>}
          {error && <p role="alert" className="users-access-error">{error}</p>}
          <div className="users-access-list">
            {visiblePeople.map((person, index) => <div key={person.id} className="users-access-row-wrap">
              <button type="button" className="users-access-row" onClick={() => openManage(person)} aria-label={`Manage ${person.name || person.email}`} disabled={!isApiConfigured()}>
                <span className="users-access-person"><Avatar name={person.name} color={['var(--mint)', 'var(--status-lavender-bg)', 'var(--status-warn-bg)', 'var(--status-info-bg)'][index % 4]} /><span><b>{person.name}</b><small>{person.email}</small></span></span>
                <span className="users-access-role"><b>{person.role || person.roles?.join(', ') || '—'}</b><small>{person.department || '—'}</small></span>
                <span className="users-access-status"><StatusBadge>{person.status}</StatusBadge></span>
              </button>
              {person.status === 'Invited' && isApiConfigured() && <button type="button" className="users-access-resend" onClick={() => resendInvitation(person)}>Resend</button>}
            </div>)}
            {!loading && !visiblePeople.length && <p className="users-access-empty">{error ? 'Users could not be loaded.' : 'No people match that search. Try another name or filter.'}</p>}
            {loading && <p role="status" className="users-access-empty">Loading users…</p>}
          </div>
          {totalPages > 1 && <div className="users-access-pagination"><span>Showing {visiblePeople.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalCount)} of {totalCount} people</span><div><span>Page {page} of {totalPages}</span><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Previous page">‹</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} aria-label="Next page">›</button></div></div>}
        </Panel>
      </div> : <>
        <PageHeader title="Users & access" description="Review team profiles and access. New invitations are created by the Super Admin." />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}><SearchField value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search name or email" label="Search people" /><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{filters.map((item) => <FilterChip key={item} selected={filter === item} onClick={() => changeFilter(item)}>{item}</FilterChip>)}</div></div>
        {notice && <p role="status" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--status-ok-bg)', color: 'var(--status-ok-fg)', fontSize: 12 }}>{notice}</p>}
        {error && <p role="alert" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
        <Panel style={{ padding: '4px 16px' }}>
          <div className="dashboard-table-scroll"><table style={styles.table}><colgroup><col style={{ width: '25%' }} /><col style={{ width: '14%' }} /><col style={{ width: '15%' }} /><col style={{ width: '12%' }} /><col style={{ width: '18%' }} /><col style={{ width: '16%' }} /></colgroup><thead><tr><th style={styles.th}>Person</th><th className="dashboard-hide-mobile" style={styles.th}>Role</th><th className="dashboard-hide-mobile" style={styles.th}>Department</th><th style={styles.th}>Status</th><th className="dashboard-hide-mobile" style={styles.th}>Last active</th><th style={styles.th}><span className="dashboard-hide-mobile">Actions</span></th></tr></thead><tbody>
            {visiblePeople.map((person, index) => <tr key={person.id}><td style={styles.td}><div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 180 }}><Avatar name={person.name} color={['var(--mint)', 'var(--status-lavender-bg)', 'var(--status-warn-bg)', 'var(--status-info-bg)'][index % 4]} /><div><b style={{ display: 'block', fontSize: 12 }}>{person.name}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{person.email}</span></div></div></td><td className="dashboard-hide-mobile" style={styles.td}>{person.role || person.roles?.join(', ') || '—'}</td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)' }}>{person.department}</td><td style={styles.td}><StatusBadge>{person.status}</StatusBadge></td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{person.lastSeen}</td><td style={styles.td}><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{person.status === 'Invited' && isApiConfigured() && <button type="button" onClick={() => resendInvitation(person)} style={{ ...styles.secondaryButton, minHeight: 33, padding: '0 10px', fontSize: 11 }}>Resend</button>}{isApiConfigured() && <button type="button" onClick={() => openManage(person)} style={{ ...styles.secondaryButton, minHeight: 33, padding: '0 10px', fontSize: 11 }}>Manage</button>}</div></td></tr>)}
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
            <form onSubmit={saveProfile} style={{ display: 'grid', gap: 11 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Full name<input required minLength={2} maxLength={150} value={managedForm.fullName} onChange={(event) => setManagedForm({ ...managedForm, fullName: event.target.value })} style={styles.input} /></label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Department<select required value={managedForm.departmentId} onChange={(event) => setManagedForm({ ...managedForm, departmentId: event.target.value })} style={styles.input}>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Position<select value={managedForm.positionId} onChange={(event) => setManagedForm({ ...managedForm, positionId: event.target.value })} style={styles.input}><option value="">None</option>{positions.map((position) => <option key={position.id} value={position.id}>{position.title}</option>)}</select></label>
              </div>
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Reports to<select value={managedForm.reportsToId} onChange={(event) => setManagedForm({ ...managedForm, reportsToId: event.target.value })} style={styles.input}><option value="">No line manager</option>{reportingPeople.filter((manager) => manager.id !== managedPerson.id).map((manager) => <option key={manager.id} value={manager.id}>{manager.fullName} · {manager.department}</option>)}</select></label>
              <button type="submit" disabled={manageBusy} style={styles.button}>{manageBusy ? 'Saving…' : 'Save profile'}</button>
            </form>
            {scope === 'superadmin' && <div style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid var(--line-soft)' }}><h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Roles & access</h3>{managedRoles.map((role) => <div key={role.roleId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid var(--line-soft)' }}><span style={{ flex: 1, fontSize: 12, fontWeight: 650 }}>{role.name}<small style={{ display: 'block', color: 'var(--muted)', fontWeight: 400 }}>{role.departmentName || 'Company-wide'}</small></span>{role.name.toLowerCase() !== 'super admin' && <button type="button" disabled={manageBusy} onClick={() => removeRole(role.roleId)} style={{ ...styles.secondaryButton, minHeight: 31, padding: '0 9px', fontSize: 11 }}>Remove</button>}</div>)}
              <form onSubmit={assignRole} style={{ display: 'grid', gridTemplateColumns: 'minmax(140px,1fr) auto auto', alignItems: 'center', gap: 8, marginTop: 10 }}><select aria-label="Choose role to assign" value={selectedRole} onChange={(event) => { setSelectedRole(event.target.value); setLimitRoleToDepartment(false) }} style={styles.input}><option value="">Add a role…</option>{availableRoles.filter((role) => !managedRoles.some((assigned) => assigned.roleId === role.id) && !role.name.toLowerCase().includes('super admin')).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select>{selectedRoleInfo?.permissions?.includes('approve_requests') && <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--muted)' }}><input type="checkbox" checked={limitRoleToDepartment} onChange={(event) => setLimitRoleToDepartment(event.target.checked)} />Department scope</label>}<button type="submit" disabled={manageBusy || !selectedRole} style={{ ...styles.secondaryButton, minHeight: 38 }}>Assign</button></form>
            </div>}
            {managedPerson.status !== 'Deactivated' && <div style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid var(--line-soft)' }}><h3 style={{ margin: '0 0 7px', fontSize: 14 }}>Account status · {managedPerson.status}</h3><label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 650 }}>Reason (recorded in audit log)<input minLength={3} maxLength={500} value={manageReason} onChange={(event) => setManageReason(event.target.value)} style={styles.input} /></label><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 9 }}>{managedPerson.status === 'Active' && <button type="button" disabled={manageBusy} onClick={() => changeStatus('suspend')} style={styles.secondaryButton}>Suspend</button>}{managedPerson.status === 'Suspended' && <button type="button" disabled={manageBusy} onClick={() => changeStatus('reactivate')} style={styles.secondaryButton}>Reactivate</button>}{['Active', 'Suspended'].includes(managedPerson.status) && <button type="button" disabled={manageBusy} onClick={() => changeStatus('deactivate')} style={{ ...styles.secondaryButton, color: 'var(--error-text)' }}>Deactivate</button>}</div></div>}
          </>}
        </section>
      </div>}

      {inviteOpen && <InviteTeamMemberDialog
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
      {bulkInviteOpen && <BulkInviteDialog onClose={() => setBulkInviteOpen(false)} onComplete={(result) => { setNotice(`${result.invited || 0} people invited from the CSV.`); setRefreshKey((key) => key + 1) }} />}
    </>
  )
}

export default UsersPage
