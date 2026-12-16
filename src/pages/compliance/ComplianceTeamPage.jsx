import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Field, Modal, Notice, PageTitle, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import { complianceApi } from '../../services/complianceApi.js'
import { managementApi } from '../../services/managementApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import '../../styles/compliance.css'

function rowsFrom(result) {
  if (Array.isArray(result)) return result
  return result?.items || []
}

function errorText(error, fallback) {
  return error?.message || fallback
}

export default function ComplianceTeamPage({ currentUser }) {
  const [team, setTeam] = useState(null)
  const [roles, setRoles] = useState([])
  const [departments, setDepartments] = useState([])
  const [candidateQuery, setCandidateQuery] = useState('')
  const [candidates, setCandidates] = useState([])
  const [candidateId, setCandidateId] = useState('')
  const [candidateRoleId, setCandidateRoleId] = useState('')
  const [candidateReason, setCandidateReason] = useState('')
  const [memberAction, setMemberAction] = useState(null)
  const [actionRoleId, setActionRoleId] = useState('')
  const [actionDepartmentId, setActionDepartmentId] = useState('')
  const [actionAccess, setActionAccess] = useState(false)
  const [actionReason, setActionReason] = useState('')
  const [loading, setLoading] = useState(isApiConfigured())
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const hasHrDirectory = currentUser?.permissions?.includes('hr_access')
  const load = useCallback(async () => {
    if (!isApiConfigured()) { setLoading(false); return }
    setLoading(true)
    setError('')
    const results = await Promise.allSettled([
      complianceApi.team(),
      managementApi.listRoleOptions(),
      managementApi.listDepartments(),
    ])
    const failures = []
    if (results[0].status === 'fulfilled') {
      const response = results[0].value?.team || results[0].value
      setTeam(response)
    } else failures.push(errorText(results[0].reason, 'The Compliance team could not be loaded.'))
    if (results[1].status === 'fulfilled') setRoles(rowsFrom(results[1].value))
    else failures.push(errorText(results[1].reason, 'Role options could not be loaded.'))
    if (results[2].status === 'fulfilled') setDepartments(rowsFrom(results[2].value))
    else failures.push(errorText(results[2].reason, 'Department options could not be loaded.'))
    if (failures.length) setError([...new Set(failures)].join(' '))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!hasHrDirectory || candidateQuery.trim().length < 2 || !team) {
      return undefined
    }
    let active = true
    const timer = window.setTimeout(async () => {
      try {
        const result = await managementApi.listUsers({ search: candidateQuery.trim(), page: 1, pageSize: 100 })
        if (!active) return
        const currentIds = new Set((team.members || []).map((member) => String(member.userId)))
        setCandidates(rowsFrom(result).filter((person) => person.status !== 'Deactivated'
          && !currentIds.has(String(person.id))
          && !String(person.department || '').toLowerCase().includes('finance')
          && String(person.role || '').toLowerCase() !== 'super admin'))
      } catch (requestError) {
        if (active) setError(errorText(requestError, 'People could not be searched.'))
      }
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [candidateQuery, hasHrDirectory, team])

  const roleById = useMemo(() => new Map(roles.map((role) => [String(role.id), role])), [roles])
  const currentMember = (team?.members || []).find((member) => String(member.userId) === String(currentUser?.id))
  const isHead = Boolean(currentMember?.isHead)
  const activeDepartments = departments.filter((department) => !String(department.name || '').toLowerCase().includes('compliance')
    && !String(department.name || '').toLowerCase().includes('finance'))
  const complianceRoles = (team?.ladder || []).filter((rung) => rung.role !== 'Super Admin').map((rung) => roleById.get(String(rung.roleId)) || { id: rung.roleId, name: rung.role })

  async function addMember(event) {
    event.preventDefault()
    if (!candidateId || !candidateRoleId || candidateReason.trim().length < 3) return
    setBusy('add-member'); setError(''); setNotice('')
    try {
      const updated = await complianceApi.setTeamMember(candidateId, { roleId: candidateRoleId, reason: candidateReason.trim() })
      setTeam(updated?.team || updated)
      setCandidateQuery(''); setCandidateId(''); setCandidateRoleId(''); setCandidateReason('')
      setNotice('Person added to the Compliance department.')
    } catch (requestError) { setError(errorText(requestError, 'This person could not be added to Compliance.')) }
    finally { setBusy('') }
  }

  function openMemberAction(type, member) {
    setActionReason('')
    setActionRoleId(roles.find((role) => role.name?.toLowerCase() === member.role?.toLowerCase())?.id || '')
    setActionDepartmentId(activeDepartments[0]?.id || '')
    setActionAccess(!member.hasAccess)
    setError('')
    setMemberAction({ type, member })
  }

  async function saveMemberAction(event) {
    event.preventDefault()
    if (!memberAction || actionReason.trim().length < 3) return
    const { member, type } = memberAction
    setBusy(`member-${member.userId}`); setError(''); setNotice('')
    try {
      const updated = type === 'remove'
        ? await complianceApi.removeTeamMember(member.userId, { departmentId: actionDepartmentId, reason: actionReason.trim() })
        : type === 'role'
          ? await complianceApi.setTeamMember(member.userId, { roleId: actionRoleId, reason: actionReason.trim() })
          : type === 'access'
            ? await complianceApi.setMemberAccess(member.userId, { fullAudit: actionAccess, reason: actionReason.trim() })
            : await complianceApi.handOverHead({ userId: member.userId, reason: actionReason.trim() })
      setTeam(updated?.team || updated)
      setMemberAction(null)
      setNotice(type === 'remove' ? `${member.fullName} moved out of Compliance.`
        : type === 'role' ? `${member.fullName}’s Compliance role updated.`
          : type === 'access' ? `Compliance access ${actionAccess ? 'granted to' : 'removed from'} ${member.fullName}.`
            : `${member.fullName} is now the Compliance head.`)
    } catch (requestError) { setError(errorText(requestError, 'The team change could not be saved.')) }
    finally { setBusy('') }
  }

  return <main className="compliance-page">
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} />
    <PageTitle eyebrow="Compliance access" title="Compliance team" description="Manage individual audit access and team leadership." actions={<Button variant="secondary" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</Button>} />

    <Notice>Compliance audit access is assigned to each person. Approval workflow stages are configured separately by Super Admin and do not grant audit access.</Notice>
    {loading && !team ? <Surface className="compliance-empty-inline" role="status">Loading the Compliance team…</Surface> : team && <>
      <section className="compliance-team-grid">
        <Surface className="compliance-team-panel">
          <header className="compliance-team-panel-heading"><div><span className="compliance-team-kicker">Workflow reference</span><h2>Approval stages</h2><p>These roles may appear in the Compliance workflow. The order does not control audit access.</p></div><StatusPill>{team.ladder?.length || 0} stages</StatusPill></header>
          <div className="compliance-team-ladder" aria-label="Compliance approval stages">
            {(team.ladder || []).map((rung, index) => {
              const role = roleById.get(String(rung.roleId))
              return <article className="compliance-team-rung" key={rung.roleId || `${rung.role}-${index}`}>
                <span className="compliance-team-rung-number">{String(index + 1).padStart(2, '0')}</span>
                <div className="compliance-team-rung-copy"><b>{role?.name || rung.role || 'Role'}</b><small>Approval workflow stage · audit access is assigned per person</small></div>
                <StatusPill>Workflow</StatusPill>
              </article>
            })}
            {!team.ladder?.length && <p className="compliance-empty-inline">No Compliance approval stages are configured.</p>}
          </div>
          <p className="compliance-team-readonly">Super Admin configures approval stages in Roles &amp; workflow. Compliance audit access is managed for each team member below.</p>
        </Surface>

        <Surface className="compliance-team-panel">
          <header className="compliance-team-panel-heading"><div><span className="compliance-team-kicker">People</span><h2>Department members</h2><p>Grant or remove audit access for each person and hand over team leadership.</p></div><StatusPill>{team.members?.length || 0} people</StatusPill></header>
          <div className="compliance-team-members">{(team.members || []).map((member) => <article className="compliance-team-member" key={member.userId}>
            <span className="compliance-team-avatar" aria-hidden="true">{member.fullName.split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase()}</span>
            <div className="compliance-team-member-copy"><b>{member.fullName}{String(member.userId).toLowerCase() === String(currentUser?.id).toLowerCase() ? ' · You' : ''}</b><span>{member.email}</span><small>{member.role || 'No role'}{member.isHead ? ' · Compliance head' : ''}</small></div>
            <div className="compliance-team-member-actions"><StatusPill>{member.hasAccess ? 'Audit access' : 'Member only'}</StatusPill>{isHead && String(member.userId).toLowerCase() !== String(currentUser?.id).toLowerCase() && <div>
              <Button variant="secondary" onClick={() => openMemberAction('access', member)}>{member.hasAccess ? 'Remove access' : 'Give audit access'}</Button>
              {!member.isHead && member.status === 'Active' && <Button variant="secondary" onClick={() => openMemberAction('handover', member)}>Make team head</Button>}
              <Button variant="secondary" onClick={() => openMemberAction('role', member)}>Change role</Button>
              <Button variant="quiet" onClick={() => openMemberAction('remove', member)}>Move out</Button>
            </div>}</div>
          </article>)}{!team.members?.length && <p className="compliance-empty-inline">No active members are in the Compliance department.</p>}</div>
          {isHead && <form className="compliance-team-add-member" onSubmit={addMember}>
            <div><b>Add a person</b><small>Adding a person moves them into Compliance and gives them the selected role.</small></div>
            {hasHrDirectory ? <>
              <Field label="Search people" value={candidateQuery} onChange={(event) => { setCandidateQuery(event.target.value); setCandidateId(''); setCandidates([]) }} placeholder="Name or company email" hint="Type at least two characters. Finance and Super Admin accounts are excluded." />
              <Field as="select" label="Person" value={candidateId} onChange={(event) => setCandidateId(event.target.value)} options={[{ value: '', label: candidates.length ? 'Choose a person' : 'Search for people first' }, ...candidates.map((person) => ({ value: person.id, label: `${person.fullName} · ${person.email}` }))]} />
              <Field as="select" label="Compliance role" value={candidateRoleId} onChange={(event) => setCandidateRoleId(event.target.value)} options={[{ value: '', label: 'Choose a role' }, ...complianceRoles.map((role) => ({ value: role.id, label: role.name }))]} />
              <Field as="textarea" label="Reason for adding" value={candidateReason} onChange={(event) => setCandidateReason(event.target.value)} minLength={3} maxLength={1000} rows={2} required placeholder="Why should this person join Compliance?" style={{ padding: 12 }} />
              <Button disabled={busy === 'add-member' || !candidateId || !candidateRoleId || candidateReason.trim().length < 3}>{busy === 'add-member' ? 'Adding…' : 'Add to Compliance'}</Button>
            </> : <Notice tone="warning">You can manage Compliance membership, but the people directory requires HR access. The backend needs a scoped candidate search so the Compliance head can find people without company-wide HR access.</Notice>}
          </form>}
        </Surface>
      </section>
      {!isHead && <Notice tone="warning">You can view the Compliance team, but only its head can change member access, roles or leadership.</Notice>}
    </>}

    {memberAction && <Modal title={memberAction.type === 'remove' ? `Move ${memberAction.member.fullName} out of Compliance` : memberAction.type === 'role' ? `Change ${memberAction.member.fullName}’s role` : memberAction.type === 'access' ? `${actionAccess ? 'Give' : 'Remove'} audit access ${actionAccess ? 'to' : 'from'} ${memberAction.member.fullName}` : `Make ${memberAction.member.fullName} the Compliance head`} onClose={() => { if (!busy) setMemberAction(null) }} footer={null}>
      <form className="compliance-form" onSubmit={saveMemberAction}>
        {memberAction.type === 'remove' ? <Field as="select" label="Move to department" value={actionDepartmentId} onChange={(event) => setActionDepartmentId(event.target.value)} options={activeDepartments.map((department) => ({ value: department.id, label: department.name }))} required /> : memberAction.type === 'role' ? <Field as="select" label="New Compliance role" value={actionRoleId} onChange={(event) => setActionRoleId(event.target.value)} options={complianceRoles.map((role) => ({ value: role.id, label: role.name }))} required /> : memberAction.type === 'access' ? <Notice>{actionAccess ? 'This person will be able to review Compliance audit records after this change.' : 'This person will no longer be able to review Compliance audit records after this change.'}</Notice> : <Notice>Leadership will transfer to this person. You will remain a Compliance team member and keep your current access.</Notice>}
        <Field as="textarea" label="Reason" value={actionReason} onChange={(event) => setActionReason(event.target.value)} minLength={3} maxLength={1000} rows={3} required placeholder="This change will be recorded in the audit log" style={{ padding: 12 }} />
        <div className="compliance-form-actions"><Button variant="secondary" type="button" disabled={Boolean(busy)} onClick={() => setMemberAction(null)}>Cancel</Button><Button disabled={Boolean(busy) || actionReason.trim().length < 3}>{busy ? 'Saving…' : 'Save change'}</Button></div>
      </form>
    </Modal>}
  </main>
}
