import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'
import { apiItems } from '../../services/useApiResource.js'

const tabs = ['Organisation', 'Permissions', 'Approval rules', 'Delegation', 'Security']

function RolesPage({ scope = 'superadmin' }) {
  const [activeTab, setActiveTab] = useState('Organisation')
  const [departments, setDepartments] = useState([])
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [categories, setCategories] = useState([])
  const [positionOptions, setPositionOptions] = useState([])
  const [users, setUsers] = useState([])
  const [rules, setRules] = useState([])
  const [delegations, setDelegations] = useState([])
  const [hierarchies, setHierarchies] = useState([])
  const [errors, setErrors] = useState([])
  const [loading, setLoading] = useState(isApiConfigured())
  const [positionEdits, setPositionEdits] = useState({})
  const [savingPosition, setSavingPosition] = useState('')
  const [notice, setNotice] = useState('')
  const [categoryEdits, setCategoryEdits] = useState({})
  const [savingCategory, setSavingCategory] = useState('')
  const [roleEdits, setRoleEdits] = useState({})
  const [ruleForm, setRuleForm] = useState(null)
  const [delegationForm, setDelegationForm] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [hierarchyEdits, setHierarchyEdits] = useState({})
  const [departmentName, setDepartmentName] = useState('')
  const [departmentBusy, setDepartmentBusy] = useState(false)

  useEffect(() => {
    if (!isApiConfigured()) { setLoading(false); return undefined }
    let active = true
    async function loadWorkflow() {
      const results = await Promise.allSettled([
        managementApi.listDepartments(),
        managementApi.listRoles(),
        managementApi.listPermissions(),
        managementApi.listRequestCategories(true),
        managementApi.listApprovalRules(),
        managementApi.listDelegations(),
        managementApi.listPositions(),
        managementApi.listUsers({ status: 'Active', page: 1, pageSize: 100 }),
      ])
      if (!active) return
      const [departmentResult, roleResult, permissionResult, categoryResult, ruleResult, delegationResult, positionResult, userResult] = results
      const failures = []
      const read = (result, label, setter) => {
        if (result.status === 'fulfilled') setter(apiItems(result.value))
        else failures.push(`${label}: ${result.reason?.message || 'could not be loaded'}`)
      }
      read(departmentResult, 'Departments', setDepartments)
      read(roleResult, 'Roles', setRoles)
      read(permissionResult, 'Permissions', setPermissions)
      read(categoryResult, 'Request categories', setCategories)
      read(ruleResult, 'Approval rules', setRules)
      read(delegationResult, 'Delegations', setDelegations)
      if (positionResult.status === 'fulfilled') setPositionOptions(apiItems(positionResult.value))
      if (userResult.status === 'fulfilled') setUsers(apiItems(userResult.value))

      const departmentRows = departmentResult.status === 'fulfilled' ? apiItems(departmentResult.value) : []
      const hierarchyResults = await Promise.allSettled(departmentRows.map((department) => managementApi.getDepartmentApprovalHierarchy(department.id)))
      if (!active) return
      const loadedHierarchies = []
      hierarchyResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          loadedHierarchies.push({ ...result.value, departmentId: result.value?.departmentId || departmentRows[index].id, departmentName: departmentRows[index].name })
        } else failures.push(`Approval hierarchy for ${departmentRows[index].name}: ${result.reason?.message || 'could not be loaded'}`)
      })
      setHierarchies(loadedHierarchies)
      setErrors(failures)
      setLoading(false)
    }
    loadWorkflow().catch((error) => {
      if (active) { setErrors([error?.message || 'Could not load workflow data.']); setLoading(false) }
    })
    return () => { active = false }
  }, [])

  const visibleTabs = scope === 'admin' ? tabs.filter((tab) => tab !== 'Security') : tabs
  const positions = hierarchies.flatMap((hierarchy) => (hierarchy.positions || []).map((position) => ({ ...position, departmentId: hierarchy.departmentId, departmentName: hierarchy.departmentName })))
  const inputStyle = { minHeight: 38, padding: '7px 10px', border: '1px solid var(--line)', borderRadius: 9, background: 'var(--surface)', color: 'var(--ink)', font: 'inherit' }
  const section = (title, hint, rows, render) => <Panel>
    <h2 style={{ margin: '0 0 5px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>{title}</h2>
    <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 12 }}>{hint}</p>
    {loading ? <p role="status">Loading from the API…</p> : rows.length ? <div>{rows.map((row, index) => <div key={row.id || row.positionId || row.key || row.name || index} style={{ padding: '12px 4px', borderTop: index ? '1px solid var(--line-soft)' : 0 }}>{render(row)}</div>)}</div> : <p style={{ color: 'var(--muted)', fontSize: 12 }}>No {title.toLowerCase()} have been returned by the API.</p>}
  </Panel>
  const requestTypeName = (value) => value === 0 || value === '0' ? 'Procurement' : value === 1 || value === '1' ? 'General' : value || 'All request types'

  async function savePosition(position) {
    const id = position.positionId
    const edit = positionEdits[id] || position
    const role = roles.find((item) => item.name?.toLowerCase() === String(position.suggestedRole || '').toLowerCase())
    if (!role?.id) { setErrors((current) => [...current, `Could not find the role mapped to ${position.position}.`]); return }
    setSavingPosition(id); setNotice('')
    try {
      const updated = await managementApi.updatePositionApprovalSettings(id, { roleId: role.id, canBeBypassed: Boolean(edit.canBeBypassed), requiresPasskey: Boolean(edit.requiresPasskey) })
      if (updated?.id) { setNotice('Sent to the Super Admin for approval.'); return }
      setHierarchies((current) => current.map((hierarchy) => ({ ...hierarchy, positions: (hierarchy.positions || []).map((item) => item.positionId === id ? { ...item, canBeBypassed: edit.canBeBypassed, requiresPasskey: edit.requiresPasskey } : item) })))
      setPositionEdits((current) => { const next = { ...current }; delete next[id]; return next })
      setNotice(`${position.position} approval security settings saved.`)
    } catch (requestError) { setErrors((current) => [...current, requestError.message || 'Could not update position security.']) }
    finally { setSavingPosition('') }
  }

  async function saveCategory(category) {
    const edit = categoryEdits[category.id] || category
    setSavingCategory(category.id); setNotice('')
    try {
      const updated = await managementApi.updateRequestCategory(category.id, { name: category.name, description: category.description || '', purchasedBy: edit.purchasedBy || 'Requester' })
      if (updated?.id && updated?.kind) { setNotice('Sent to the Super Admin for approval.'); return }
      setCategories((current) => current.map((item) => item.id === category.id ? updated : item))
      setNotice(`${category.name} purchasing route updated.`)
    } catch (requestError) { setErrors((current) => [...current, requestError.message || 'Could not update this category.']) }
    finally { setSavingCategory('') }
  }

  async function saveRole(role) {
    const permissions = roleEdits[role.id] ?? (role.permissions || []).map((item) => typeof item === 'string' ? item : item.code).filter(Boolean)
    setBusyId(`role:${role.id}`); setNotice('')
    try {
      const result = await managementApi.updateRolePermissions(role.id, { permissions, reason: 'Updated from Roles & workflow' })
      if (result?.kind || result?.status === 202) { setNotice('Role permission change sent to the Super Admin for approval.'); return }
      setRoles((current) => current.map((item) => item.id === role.id ? { ...item, permissions } : item))
      setRoleEdits((current) => { const next = { ...current }; delete next[role.id]; return next })
      setNotice(`${role.name} permissions saved.`)
    } catch (error) { setErrors((current) => [...current, error.message || 'Could not save role permissions.']) }
    finally { setBusyId('') }
  }

  async function createRule(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const departmentId = form.get('departmentId') || null
    const categoryId = form.get('categoryId') || null
    const minAmount = form.get('minAmount') ? Number(form.get('minAmount')) : null
    const maxAmount = form.get('maxAmount') ? Number(form.get('maxAmount')) : null
    setBusyId('rule:new')
    try {
      const payload = { categoryId, departmentId, requestType: form.get('requestType') || null, minAmount, maxAmount, finalLevel: Number(form.get('finalLevel')), requiresReconciliation: form.get('requiresReconciliation') === 'on', whenLastApproverAway: form.get('whenLastApproverAway'), reason: 'Configured from Roles & workflow' }
      const result = ruleForm?.id ? await managementApi.updateApprovalRule(ruleForm.id, payload) : await managementApi.createApprovalRule(payload)
      if (result?.kind || result?.status === 202) setNotice('Approval rule sent to the Super Admin for approval.')
      else { setRules((current) => ruleForm?.id ? current.map((item) => item.id === ruleForm.id ? result : item) : [...current, result]); setNotice(ruleForm?.id ? 'Approval rule updated.' : 'Approval rule created.') }
      setRuleForm(null)
    } catch (error) { setErrors((current) => [...current, error.message || 'Could not create approval rule.']) }
    finally { setBusyId('') }
  }

  async function deactivateRule(rule) {
    if (!window.confirm('Switch off this approval rule? It will not affect requests already submitted.')) return
    setBusyId(`rule:${rule.id}`)
    try {
      await managementApi.deleteApprovalRule(rule.id)
      setRules((current) => current.map((item) => item.id === rule.id ? { ...item, isActive: false } : item))
      setNotice('Approval rule switched off.')
    } catch (error) { setErrors((current) => [...current, error.message || 'Could not switch off this rule.']) }
    finally { setBusyId('') }
  }

  async function createDelegation(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusyId('delegation:new')
    try {
      const result = await managementApi.createDelegation({ fromUserId: form.get('fromUserId'), toUserId: form.get('toUserId'), startsAt: new Date(form.get('startsAt')).toISOString(), endsAt: new Date(form.get('endsAt')).toISOString(), reason: form.get('reason') })
      setDelegations((current) => [result, ...current]); setDelegationForm(null); setNotice('Delegation created.')
    } catch (error) { setErrors((current) => [...current, error.message || 'Could not create delegation.']) }
    finally { setBusyId('') }
  }

  async function endDelegation(item) {
    setBusyId(`delegation:${item.id}`)
    try {
      await managementApi.endDelegation(item.id)
      setDelegations((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: 'Ended' } : entry))
      setNotice('Delegation ended.')
    } catch (error) { setErrors((current) => [...current, error.message || 'Could not end delegation.']) }
    finally { setBusyId('') }
  }

  function ladderFor(hierarchy) {
    return hierarchyEdits[hierarchy.departmentId] ?? (hierarchy.positions || []).map((item) => ({ positionId: item.positionId, scope: item.scope || 'Department' }))
  }

  async function saveLadder(hierarchy) {
    const rungs = ladderFor(hierarchy)
    setBusyId(`ladder:${hierarchy.departmentId}`); setNotice('')
    try {
      const result = await managementApi.updateDepartmentApprovalHierarchy(hierarchy.departmentId, { rungs })
      if (result?.kind || result?.status === 202) { setNotice('Department approval ladder sent to the Super Admin for approval.'); return }
      const positions = result.positions || []
      setHierarchies((current) => current.map((item) => item.departmentId === hierarchy.departmentId ? { ...item, ...result, positions } : item))
      setHierarchyEdits((current) => { const next = { ...current }; delete next[hierarchy.departmentId]; return next })
      setNotice(`${hierarchy.departmentName} approval ladder saved.`)
    } catch (error) { setErrors((current) => [...current, error.message || 'Could not save the department ladder.']) }
    finally { setBusyId('') }
  }

  async function createDepartment(event) {
    event.preventDefault()
    const name = departmentName.trim()
    if (!name) return
    setDepartmentBusy(true); setErrors([]); setNotice('')
    try {
      const department = await managementApi.createDepartment({ name })
      setDepartments((current) => [...current.filter((item) => item.id !== department.id), department].sort((a, b) => a.name.localeCompare(b.name)))
      setDepartmentName('')
      try {
        const hierarchy = await managementApi.getDepartmentApprovalHierarchy(department.id)
        setHierarchies((current) => [...current.filter((item) => item.departmentId !== department.id), {
          ...hierarchy,
          departmentId: hierarchy?.departmentId || department.id,
          departmentName: department.name,
        }])
      } catch {
        // The department is already saved; keep it visible even if the ladder refresh fails.
      }
      setNotice(`${department.name} department added with the standard approval ladder.`)
    } catch (error) {
      setErrors([error.message || 'Could not add this department.'])
    } finally { setDepartmentBusy(false) }
  }

  async function deleteDepartment(department) {
    const confirmed = window.confirm(`Delete ${department.name}? Its history will be kept. Move assigned users to another department first.`)
    if (!confirmed) return
    setDepartmentBusy(true); setErrors([]); setNotice('')
    try {
      await managementApi.deleteDepartment(department.id)
      setDepartments((current) => current.filter((item) => item.id !== department.id))
      setHierarchies((current) => current.filter((item) => item.departmentId !== department.id))
      setHierarchyEdits((current) => { const next = { ...current }; delete next[department.id]; return next })
      setNotice(`${department.name} department deleted from the active department list.`)
    } catch (error) {
      setErrors([error.message || 'Could not delete this department.'])
    } finally { setDepartmentBusy(false) }
  }

  return <>
    <PageHeader title="Roles & workflow" description="View the departments, access rules, and approval configuration returned by the service." />
    {errors.length > 0 && <div role="alert" style={{ margin: '0 0 14px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>
      {errors.map((error) => <p key={error} style={{ margin: 0 }}>{error}</p>)}
    </div>}
    {notice && <p role="status" style={{ color: 'var(--status-ok-fg)', fontSize: 12 }}>{notice}</p>}
    {!isApiConfigured() && <Panel><p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Connect to the API to load roles and workflow settings.</p></Panel>}
    <div role="tablist" aria-label="Roles and workflow settings" style={{ display: 'flex', gap: 5, overflowX: 'auto', marginBottom: 16, padding: 5, border: '1px solid var(--line)', borderRadius: 999, background: 'var(--line-soft)' }}>{visibleTabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} style={{ minHeight: 38, padding: '0 15px', border: 0, borderRadius: 999, background: activeTab === tab ? 'var(--ink)' : 'transparent', color: activeTab === tab ? 'var(--on-inverse)' : 'var(--muted)', font: 'inherit', fontSize: 12, fontWeight: 650, cursor: 'pointer', whiteSpace: 'nowrap' }}>{tab}</button>)}</div>
    <div role="tabpanel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))', gap: 14 }}>
      {activeTab === 'Organisation' && <>
        {section('Departments', 'Departments configured for this company.', departments, (department) => <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><div><b>{department.name}</b>{department.userCount != null && <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{department.userCount} people</p>}</div>{scope === 'superadmin' && <button type="button" disabled={departmentBusy} aria-label={`Delete ${department.name}`} onClick={() => deleteDepartment(department)} style={{ ...inputStyle, color: 'var(--error-text)', borderColor: 'var(--error-text)', minHeight: 34 }}>Delete</button>}</div>)}
        {scope === 'superadmin' && <Panel><h2 style={{ margin: '0 0 6px', fontSize: 17 }}>Add department</h2><p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 12 }}>New departments get the standard approval ladder, which you can adjust below.</p><form onSubmit={createDepartment} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input aria-label="Department name" required minLength={2} maxLength={100} value={departmentName} onChange={(event) => setDepartmentName(event.target.value)} placeholder="Department name" style={{ ...inputStyle, flex: '1 1 190px' }} /><button type="submit" disabled={departmentBusy || !departmentName.trim()} style={inputStyle}>{departmentBusy ? 'Saving…' : 'Add department'}</button></form></Panel>}
        {hierarchies.map((hierarchy) => { const rungs = ladderFor(hierarchy); const update = (next) => setHierarchyEdits((current) => ({ ...current, [hierarchy.departmentId]: next })); const discard = () => setHierarchyEdits((current) => { const next = { ...current }; delete next[hierarchy.departmentId]; return next }); return <Panel key={hierarchy.departmentId}><h2 style={{ margin: '0 0 5px', fontSize: 17 }}>{hierarchy.departmentName} approval ladder</h2><p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 11 }}>Order approvers from the first stage to the final stage. Bank scope lets approvers act across departments.</p>{rungs.map((rung, index) => <div key={`${hierarchy.departmentId}-${index}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px,1fr) minmax(120px,.6fr) auto', gap: 7, marginBottom: 7 }}><select aria-label={`Approver position ${index + 1}`} value={rung.positionId} onChange={(event) => update(rungs.map((item, i) => i === index ? { ...item, positionId: event.target.value } : item))} style={inputStyle}>{positionOptions.map((position) => <option key={position.id} value={position.id}>{position.title || position.name}</option>)}</select><select aria-label={`Scope ${index + 1}`} value={rung.scope || 'Department'} onChange={(event) => update(rungs.map((item, i) => i === index ? { ...item, scope: event.target.value } : item))} style={inputStyle}><option value="Department">Department</option><option value="Bank">Bank</option></select><div style={{ display: 'flex', gap: 3 }}><button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => { const next = [...rungs]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; update(next) }} style={inputStyle}>↑</button><button type="button" aria-label="Move later" disabled={index === rungs.length - 1} onClick={() => { const next = [...rungs]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; update(next) }} style={inputStyle}>↓</button><button type="button" aria-label="Remove position" onClick={() => update(rungs.filter((_, i) => i !== index))} style={inputStyle}>×</button></div></div>)}<div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}><button type="button" onClick={() => update([...rungs, { positionId: positionOptions.find((item) => !rungs.some((rung) => rung.positionId === item.id))?.id || positionOptions[0]?.id || '', scope: 'Department' }])} disabled={!positionOptions.length} style={inputStyle}>+ Add stage</button><button type="button" onClick={() => saveLadder(hierarchy)} disabled={busyId === `ladder:${hierarchy.departmentId}` || !rungs.length || rungs.some((item) => !item.positionId)} style={inputStyle}>{busyId === `ladder:${hierarchy.departmentId}` ? 'Saving…' : 'Save ladder'}</button>{hierarchyEdits[hierarchy.departmentId] && <button type="button" onClick={discard} disabled={busyId === `ladder:${hierarchy.departmentId}`} style={inputStyle}>Cancel changes</button>}</div></Panel> })}
      </>}
      {activeTab === 'Permissions' && <>
        {section('Roles', 'Edit the permission set for each role. The API applies permission and approval rules.', roles, (role) => { const current = roleEdits[role.id] ?? (role.permissions || []).map((item) => typeof item === 'string' ? item : item.code).filter(Boolean); const fixed = role.name?.toLowerCase() === 'super admin'; const discard = () => setRoleEdits((edits) => { const next = { ...edits }; delete next[role.id]; return next }); return <><b>{role.name}</b><p style={{ margin: '4px 0 10px', color: 'var(--muted)', fontSize: 11 }}>{role.description || ''}</p>{!fixed && <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 7 }}>{permissions.filter((permission) => !permission.superAdminOnly).map((permission) => { const code = permission.code || permission.name; return <label key={code} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--muted)', fontSize: 11 }}><input type="checkbox" checked={current.includes(code)} onChange={(event) => setRoleEdits((edits) => ({ ...edits, [role.id]: event.target.checked ? [...current, code] : current.filter((item) => item !== code) }))} />{code}</label> })}</div><div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:10 }}><button type="button" disabled={busyId === `role:${role.id}`} onClick={() => saveRole(role)} style={inputStyle}>{busyId === `role:${role.id}` ? 'Saving…' : 'Save permissions'}</button>{roleEdits[role.id] && <button type="button" disabled={busyId === `role:${role.id}`} onClick={discard} style={inputStyle}>Cancel changes</button>}</div></>}{fixed && <p style={{ color: 'var(--muted)', fontSize: 11 }}>The Super Admin role is fixed by the backend.</p>}</>})}
        {section('Permission definitions', 'Permissions the service makes available.', permissions, (permission) => <><b>{permission.code || permission.name}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{permission.description || ''}</p></>)}
      </>}
      {activeTab === 'Approval rules' && <>
        <Panel><h2 style={{ margin: '0 0 7px', fontSize: 17 }}>Rule controls</h2><p style={{ margin: '0 0 10px', color: 'var(--muted)', fontSize: 12 }}>Create or edit ladder-based approval routes and switch off rules.</p><button type="button" onClick={() => setRuleForm((current) => current ? null : {})} style={inputStyle}>+ New approval rule</button>{ruleForm && <form onSubmit={createRule} style={{ display: 'grid', gap: 8, marginTop: 12 }}><div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}><b style={{ fontSize:12 }}>{ruleForm.id ? 'Edit approval rule' : 'New approval rule'}</b><button type="button" aria-label="Close approval rule form" title="Close" onClick={() => setRuleForm(null)} style={{ ...inputStyle, width:36, height:36, padding:0, borderRadius:'50%', fontSize:20 }}>×</button></div><select name="categoryId" defaultValue={ruleForm.categoryId || ''} style={inputStyle}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><select name="departmentId" defaultValue={ruleForm.departmentId || ''} style={inputStyle}><option value="">All departments</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><select name="requestType" defaultValue={ruleForm.requestType ?? ''} style={inputStyle}><option value="">Both request types</option><option value="Procurement">Procurement</option><option value="General">General</option></select><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><input name="minAmount" type="number" min="0" placeholder="Minimum amount" defaultValue={ruleForm.minAmount ?? ''} style={inputStyle} /><input name="maxAmount" type="number" min="0" placeholder="Maximum amount (optional)" defaultValue={ruleForm.maxAmount ?? ''} style={inputStyle} /></div><label style={{ fontSize: 12 }}>Final approval level<input name="finalLevel" type="number" required min="1" max="10" defaultValue={ruleForm.finalLevel ?? 3} style={{ ...inputStyle, display: 'block', width: '100%', marginTop: 4 }} /></label><select name="whenLastApproverAway" defaultValue={ruleForm.whenLastApproverAway || 'GoUpLadder'} style={inputStyle}><option value="GoUpLadder">If final approver is away: go up ladder</option><option value="EndAtPrevious">End at previous approver</option><option value="Refuse">Refuse submission</option></select><label style={{ display: 'flex', gap: 7, fontSize: 12 }}><input name="requiresReconciliation" type="checkbox" defaultChecked={Boolean(ruleForm.requiresReconciliation)} />Require finance reconciliation</label><div style={{ display: 'flex', gap: 8 }}><button disabled={busyId === 'rule:new'} style={inputStyle}>{busyId === 'rule:new' ? 'Saving…' : ruleForm.id ? 'Save rule' : 'Create rule'}</button><button type="button" onClick={() => setRuleForm(null)} style={inputStyle}>Cancel</button></div></form>}</Panel>
        {section('Request categories', 'Choose whether Finance pays the requester or a vendor ordered by Procurement.', categories, (category) => { const discard = () => setCategoryEdits((current) => { const next = { ...current }; delete next[category.id]; return next }); return <><b>{category.name}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{category.description || ''}</p><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 9 }}><label style={{ display: 'grid', gap: 4, fontSize: 11 }}>Purchasing route<select value={(categoryEdits[category.id]?.purchasedBy ?? category.purchasedBy) || 'Requester'} onChange={(event) => setCategoryEdits((current) => ({ ...current, [category.id]: { ...(current[category.id] || category), purchasedBy: event.target.value } }))} style={{ padding: '7px 10px', border: '1px solid var(--line)', borderRadius: 9, background: 'var(--surface)', color: 'var(--ink)' }}><option value="Requester">Requester buys</option><option value="ProcurementOfficer">Procurement orders from vendor</option></select></label><button type="button" disabled={savingCategory === category.id} onClick={() => saveCategory(category)} style={{ marginTop: 16, padding: '7px 12px', border: '1px solid var(--line)', borderRadius: 9, background: 'var(--surface)', color: 'var(--ink)', cursor: 'pointer' }}>{savingCategory === category.id ? 'Saving…' : 'Save'}</button>{categoryEdits[category.id] && <button type="button" disabled={savingCategory === category.id} onClick={discard} style={{ marginTop: 16, ...inputStyle }}>Cancel changes</button>}</div></> })}
        {section('Approval rules', 'Rules the API applies to new requests.', rules, (rule) => {
          const category = categories.find((item) => item.id === rule.categoryId)
          const department = departments.find((item) => item.id === rule.departmentId)
          return <><b>{requestTypeName(rule.requestType)}{category?.name ? ` · ${category.name}` : ''}</b><p style={{ margin: '4px 0 8px', color: 'var(--muted)', fontSize: 11 }}>{department?.name || (rule.departmentId ? `Department ${rule.departmentId}` : 'All departments')} · Minimum: {rule.minAmount ?? '—'} · Maximum: {rule.maxAmount ?? '—'} · Final level: {rule.finalLevel ?? (rule.steps?.length ? `${rule.steps.length}-step custom route` : '—')} · {rule.isActive === false ? 'Inactive' : 'Active'}</p>{rule.isActive !== false && <div style={{ display: 'flex', gap: 7 }}>{!rule.steps?.length && <button type="button" onClick={() => setRuleForm(rule)} style={inputStyle}>Edit</button>}<button type="button" disabled={busyId === `rule:${rule.id}`} onClick={() => deactivateRule(rule)} style={inputStyle}>{busyId === `rule:${rule.id}` ? 'Saving…' : 'Switch off rule'}</button></div>}</>
        })}
      </>}
      {activeTab === 'Delegation' && <><Panel><h2 style={{ margin: '0 0 8px', fontSize: 17 }}>Delegation controls</h2>{!delegationForm && <button type="button" onClick={() => setDelegationForm(true)} style={inputStyle}>+ New delegation</button>}{delegationForm && <><div style={{ display:'flex', justifyContent:'flex-end' }}><button type="button" aria-label="Close delegation form" title="Close" onClick={() => setDelegationForm(null)} style={{ ...inputStyle, width:36, height:36, padding:0, borderRadius:'50%', fontSize:20 }}>×</button></div><form onSubmit={createDelegation} style={{ display: 'grid', gap: 8, marginTop: 4 }}><select name="fromUserId" required style={inputStyle}><option value="">Approver to delegate for</option>{users.map((user) => <option key={user.id} value={user.id}>{user.fullName || user.name || user.email}</option>)}</select><select name="toUserId" required style={inputStyle}><option value="">Delegate</option>{users.map((user) => <option key={user.id} value={user.id}>{user.fullName || user.name || user.email}</option>)}</select><input name="startsAt" type="datetime-local" required style={inputStyle} /><input name="endsAt" type="datetime-local" required style={inputStyle} /><input name="reason" required placeholder="Reason" style={inputStyle} /><div style={{ display:'flex', gap:8, flexWrap:'wrap' }}><button disabled={busyId === 'delegation:new'} style={inputStyle}>{busyId === 'delegation:new' ? 'Saving…' : 'Create delegation'}</button><button type="button" disabled={busyId === 'delegation:new'} onClick={() => setDelegationForm(null)} style={inputStyle}>Cancel</button></div></form></>}</Panel>{section('Delegations', 'Delegations configured for this account or organisation.', delegations, (item) => <><b>{item.fromUser?.fullName || item.fromUserName || item.fromUserId || '—'} → {item.toUser?.fullName || item.toUserName || item.toUserId || '—'}</b><p style={{ margin: '4px 0 8px', color: 'var(--muted)', fontSize: 11 }}>{item.startsAt || ''} – {item.endsAt || ''} · {item.status || ''}</p>{!['Ended', 'Cancelled', 'Expired'].includes(item.status) && <button type="button" disabled={busyId === `delegation:${item.id}`} onClick={() => endDelegation(item)} style={inputStyle}>End delegation</button>}</>)}</>}
      {activeTab === 'Security' && section('Approval position security', 'Choose which approval stages require a passkey and whether an unavailable approver can be bypassed.', positions, (position) => { const edit = positionEdits[position.positionId] || position; const discard = () => setPositionEdits((current) => { const next = { ...current }; delete next[position.positionId]; return next }); return <><b>{position.departmentName} · {position.position}</b><div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginTop: 10 }}><label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12 }}><input type="checkbox" checked={Boolean(edit.requiresPasskey)} onChange={(event) => setPositionEdits((current) => ({ ...current, [position.positionId]: { ...edit, requiresPasskey: event.target.checked } }))} />Require passkey</label><label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12 }}><input type="checkbox" checked={Boolean(edit.canBeBypassed)} onChange={(event) => setPositionEdits((current) => ({ ...current, [position.positionId]: { ...edit, canBeBypassed: event.target.checked } }))} />Allow bypass if unavailable</label><button type="button" disabled={savingPosition === position.positionId} onClick={() => savePosition(position)} style={{ padding: '7px 12px', border: '1px solid var(--line)', borderRadius: 10, background: 'var(--surface)', color: 'var(--ink)', cursor: 'pointer' }}>{savingPosition === position.positionId ? 'Saving…' : 'Save'}</button>{positionEdits[position.positionId] && <button type="button" disabled={savingPosition === position.positionId} onClick={discard} style={inputStyle}>Cancel changes</button>}</div><p style={{ margin: '7px 0 0', color: 'var(--muted)', fontSize: 11 }}>Role: {position.suggestedRole || '—'} · Current: passkey {position.requiresPasskey ? 'required' : 'not required'} · bypass {position.canBeBypassed ? 'allowed' : 'not allowed'}</p></> })}
    </div>
  </>
}

export default RolesPage
