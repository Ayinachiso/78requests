import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import Avatar from '../../components/Avatar.jsx'
import SearchField from '../../components/SearchField.jsx'
import FilterChip from '../../components/FilterChip.jsx'
import Icon from '../../components/Icon.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { people as demoPeople } from '../../data/superAdminDemoData.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'

const filters = ['All', 'Active', 'Invited', 'Suspended', 'Deactivated']
const pageSize = 20

function UsersPage() {
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [remotePeople, setRemotePeople] = useState([])
  const [remoteTotalCount, setRemoteTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [departments, setDepartments] = useState([])
  const [positions, setPositions] = useState([])
  const [invite, setInvite] = useState({ fullName: '', email: '', departmentId: '', positionId: '' })
  const [inviteBusy, setInviteBusy] = useState(false)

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
    if (!inviteOpen || !isApiConfigured()) return undefined
    let active = true
    Promise.allSettled([managementApi.listDepartments(), managementApi.listPositions()]).then(([departmentResult, positionResult]) => {
      if (!active) return
      if (departmentResult.status === 'fulfilled') setDepartments(departmentResult.value || [])
      else setError(departmentResult.reason?.message || 'Could not load departments.')
      if (positionResult.status === 'fulfilled') setPositions(positionResult.value || [])
    })
    return () => { active = false }
  }, [inviteOpen])

  const localPeople = useMemo(() => {
    if (isApiConfigured()) return []
    return demoPeople.filter((person) => (filter === 'All' || person.status === filter)
      && `${person.name} ${person.email} ${person.role} ${person.department}`.toLowerCase().includes(query.trim().toLowerCase()))
      .slice((page - 1) * pageSize, page * pageSize)
  }, [filter, page, query])
  const people = isApiConfigured() ? remotePeople : localPeople
  const totalCount = isApiConfigured() ? remoteTotalCount : demoPeople.filter((person) => (filter === 'All' || person.status === filter)
    && `${person.name} ${person.email} ${person.role} ${person.department}`.toLowerCase().includes(query.trim().toLowerCase())).length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const visiblePeople = useMemo(() => people.map((person) => ({
    ...person,
    name: person.fullName || person.name,
    role: Array.isArray(person.roles) ? person.roles.join(', ') : person.role,
    lastSeen: person.lastLoginAt ? new Date(person.lastLoginAt).toLocaleString() : person.lastSeen || '—',
  })), [people])

  function changeFilter(value) {
    setFilter(value)
    setPage(1)
  }

  async function sendInvite(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!invite.departmentId) { setError('Choose a department before sending the invitation.'); return }
    setInviteBusy(true)
    try {
      const result = await managementApi.createUser({
        fullName: invite.fullName.trim(),
        email: invite.email.trim().toLowerCase(),
        departmentId: invite.departmentId,
        positionId: invite.positionId || null,
        reportsToId: null,
      })
      setNotice(result.emailSent ? `Invitation sent to ${result.email}.` : `The account was created, but the email could not be sent. Use Resend invitation after email is configured.`)
      setInviteOpen(false)
      setInvite({ fullName: '', email: '', departmentId: '', positionId: '' })
      setFilter('All')
      setPage(1)
      setRefreshKey((key) => key + 1)
    } catch (submitError) {
      setError(submitError.message || 'Could not create the invitation.')
    } finally {
      setInviteBusy(false)
    }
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

  return (
    <>
      <PageHeader title="Users & access" description="Create people, assign roles, and review who has access to your workspace." actions={<button type="button" onClick={() => { setError(''); setNotice(''); setInviteOpen(true) }} style={styles.button}><Icon name="plus" size={17} />Invite team member</button>} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}><SearchField value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search name or email" label="Search people" /><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{filters.map((item) => <FilterChip key={item} selected={filter === item} onClick={() => changeFilter(item)}>{item}</FilterChip>)}</div></div>
      {notice && <p role="status" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--status-ok-bg)', color: 'var(--status-ok-fg)', fontSize: 12 }}>{notice}</p>}
      {error && <p role="alert" style={{ margin: '0 0 12px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
      <Panel style={{ padding: '4px 16px' }}>
        <div className="dashboard-table-scroll"><table style={styles.table}><thead><tr><th style={styles.th}>Person</th><th className="dashboard-hide-mobile" style={styles.th}>Role</th><th className="dashboard-hide-mobile" style={styles.th}>Department</th><th style={styles.th}>Status</th><th className="dashboard-hide-mobile" style={styles.th}>Last active</th><th style={styles.th}><span className="dashboard-hide-mobile">Actions</span></th></tr></thead><tbody>
          {visiblePeople.map((person, index) => <tr key={person.id}><td style={styles.td}><div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 180 }}><Avatar name={person.name} color={['var(--mint)', 'var(--status-lavender-bg)', 'var(--status-warn-bg)', 'var(--status-info-bg)'][index % 4]} /><div><b style={{ display: 'block', fontSize: 12 }}>{person.name}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{person.email}</span></div></div></td><td className="dashboard-hide-mobile" style={styles.td}>{person.role || person.roles?.join(', ') || '—'}</td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)' }}>{person.department}</td><td style={styles.td}><StatusBadge>{person.status}</StatusBadge></td><td className="dashboard-hide-mobile" style={{ ...styles.td, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{person.lastSeen}</td><td style={styles.td}>{person.status === 'Invited' && isApiConfigured() ? <button type="button" onClick={() => resendInvitation(person)} style={{ ...styles.secondaryButton, minHeight: 33, padding: '0 10px', fontSize: 11 }}>Resend</button> : <span aria-hidden="true" style={{ color: 'var(--muted)' }}>—</span>}</td></tr>)}
        </tbody></table></div>
        {!loading && !visiblePeople.length && <p style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>{error ? 'Users could not be loaded.' : 'No people match that search. Try another name or filter.'}</p>}
        {loading && <p role="status" style={{ padding: 28, color: 'var(--muted)', textAlign: 'center', fontSize: 13 }}>Loading users…</p>}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '13px 10px', color: 'var(--muted)', fontSize: 11 }}><span>Showing {visiblePeople.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalCount)} of {totalCount} people</span><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span>Page {page} of {totalPages}</span><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Previous page" style={{ ...styles.secondaryButton, minHeight: 32, padding: '0 9px' }}>‹</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} aria-label="Next page" style={{ ...styles.secondaryButton, minHeight: 32, padding: '0 9px' }}>›</button></div></div>
      </Panel>

      {inviteOpen && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !inviteBusy) setInviteOpen(false) }} style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(15,20,17,.48)' }}>
        <section role="dialog" aria-modal="true" aria-labelledby="invite-title" style={{ width: 'min(100%, 520px)', maxHeight: 'min(90vh, 720px)', overflowY: 'auto', padding: 24, border: '1px solid var(--line)', borderRadius: 22, background: 'var(--surface)', color: 'var(--ink)', boxShadow: '0 24px 80px rgba(0,0,0,.24)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 18 }}><div><h2 id="invite-title" style={{ margin: 0, fontFamily: 'Sora, Inter, sans-serif', fontSize: 22 }}>Invite a team member</h2><p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 12, lineHeight: 1.5 }}>They’ll receive a one-time email link to set their password. New invitations start with the Employee role.</p></div><button type="button" aria-label="Close invitation form" onClick={() => setInviteOpen(false)} style={{ width: 36, height: 36, border: '1px solid var(--line)', borderRadius: 12, background: 'var(--surface)', color: 'var(--ink)', fontSize: 20, cursor: 'pointer' }}>×</button></div>
          <form onSubmit={sendInvite} style={{ display: 'grid', gap: 13 }}>
            <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 650 }}>Full name<input required minLength={2} maxLength={150} value={invite.fullName} onChange={(event) => setInvite({ ...invite, fullName: event.target.value })} style={styles.input} /></label>
            <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 650 }}>Bank 78 email<input required type="email" placeholder="firstname.lastname@bank78.co" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} style={styles.input} /></label>
            <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 650 }}>Department<select required value={invite.departmentId} onChange={(event) => setInvite({ ...invite, departmentId: event.target.value })} style={styles.input}><option value="">Choose a department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
            <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 650 }}>Position <span style={{ color: 'var(--muted)', fontWeight: 400 }}>Optional</span><select value={invite.positionId} onChange={(event) => setInvite({ ...invite, positionId: event.target.value })} style={styles.input}><option value="">Choose later</option>{positions.map((position) => <option key={position.id} value={position.id}>{position.title}</option>)}</select></label>
            {error && <p role="alert" style={{ margin: 0, color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
            <button className="reference-submit" type="submit" disabled={inviteBusy || !isApiConfigured()} style={{ marginTop: 4 }}>{inviteBusy ? 'Sending invitation…' : 'Send invitation'}</button>
            {!isApiConfigured() && <p style={{ margin: 0, color: 'var(--muted)', fontSize: 11 }}>Connect the API to invite people.</p>}
          </form>
        </section>
      </div>}
    </>
  )
}

export default UsersPage
