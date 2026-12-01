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
  const [rules, setRules] = useState([])
  const [delegations, setDelegations] = useState([])
  const [hierarchies, setHierarchies] = useState([])
  const [errors, setErrors] = useState([])
  const [loading, setLoading] = useState(isApiConfigured())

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
      ])
      if (!active) return
      const [departmentResult, roleResult, permissionResult, categoryResult, ruleResult, delegationResult] = results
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
  const section = (title, hint, rows, render) => <Panel>
    <h2 style={{ margin: '0 0 5px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>{title}</h2>
    <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 12 }}>{hint}</p>
    {loading ? <p role="status">Loading from the API…</p> : rows.length ? <div>{rows.map((row, index) => <div key={row.id || row.positionId || row.key || row.name || index} style={{ padding: '12px 4px', borderTop: index ? '1px solid var(--line-soft)' : 0 }}>{render(row)}</div>)}</div> : <p style={{ color: 'var(--muted)', fontSize: 12 }}>No {title.toLowerCase()} have been returned by the API.</p>}
  </Panel>
  const requestTypeName = (value) => value === 0 || value === '0' ? 'Procurement' : value === 1 || value === '1' ? 'General' : value || 'All request types'

  return <>
    <PageHeader title="Roles & workflow" description="View the departments, access rules, and approval configuration returned by the service." />
    {errors.length > 0 && <div role="alert" style={{ margin: '0 0 14px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>
      {errors.map((error) => <p key={error} style={{ margin: 0 }}>{error}</p>)}
    </div>}
    {!isApiConfigured() && <Panel><p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Connect to the API to load roles and workflow settings.</p></Panel>}
    <div role="tablist" aria-label="Roles and workflow settings" style={{ display: 'flex', gap: 5, overflowX: 'auto', marginBottom: 16, padding: 5, border: '1px solid var(--line)', borderRadius: 999, background: 'var(--line-soft)' }}>{visibleTabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} style={{ minHeight: 38, padding: '0 15px', border: 0, borderRadius: 999, background: activeTab === tab ? 'var(--ink)' : 'transparent', color: activeTab === tab ? 'var(--on-inverse)' : 'var(--muted)', font: 'inherit', fontSize: 12, fontWeight: 650, cursor: 'pointer', whiteSpace: 'nowrap' }}>{tab}</button>)}</div>
    <div role="tabpanel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))', gap: 14 }}>
      {activeTab === 'Organisation' && <>
        {section('Departments', 'Departments configured for this company.', departments, (department) => <><b>{department.name}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{department.userCount ?? 0} people{department.isActive === false ? ' · Inactive' : ''}</p></>)}
        {section('Reporting lines', 'Approval positions configured in each department hierarchy.', positions, (position) => <><b>{position.departmentName} · {position.position}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>Level {position.level}</p></>)}
      </>}
      {activeTab === 'Permissions' && <>
        {section('Roles', 'Role definitions returned by the API.', roles, (role) => <><b>{role.name}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{role.description || ''}</p><p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 11 }}>{(role.permissions || []).map((item) => typeof item === 'string' ? item : item.code || item.name).filter(Boolean).join(' · ') || 'No permissions returned'}</p></>)}
        {section('Permission definitions', 'Permissions the service makes available.', permissions, (permission) => <><b>{permission.code || permission.name}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{permission.description || ''}</p></>)}
      </>}
      {activeTab === 'Approval rules' && <>
        {section('Request categories', 'Active categories configured by an administrator.', categories, (category) => <><b>{category.name}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{category.description || ''}</p></>)}
        {section('Approval rules', 'Rules the API applies to new requests.', rules, (rule) => {
          const category = categories.find((item) => item.id === rule.categoryId)
          const department = departments.find((item) => item.id === rule.departmentId)
          return <><b>{requestTypeName(rule.requestType)}{category?.name ? ` · ${category.name}` : ''}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{department?.name || (rule.departmentId ? `Department ${rule.departmentId}` : 'All departments')} · Minimum: {rule.minAmount ?? '—'} · Maximum: {rule.maxAmount ?? '—'} · Final level: {rule.finalLevel ?? '—'} · {rule.isActive === false ? 'Inactive' : 'Active'}</p></>
        })}
      </>}
      {activeTab === 'Delegation' && section('Delegations', 'Delegation records returned for your account.', delegations, (item) => <><b>{item.fromUser?.fullName || item.fromUserName || item.fromUserId || '—'} → {item.toUser?.fullName || item.toUserName || item.toUserId || '—'}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>{item.startsAt || ''} – {item.endsAt || ''} · {item.status || ''}</p></>)}
      {activeTab === 'Security' && section('Approval position security', 'Security settings returned with each department’s approval hierarchy.', positions, (position) => <><b>{position.departmentName} · {position.position}</b><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 11 }}>Suggested role: {position.suggestedRole || '—'} · Can be bypassed: {position.canBeBypassed ? 'Yes' : 'No'} · Passkey required: {position.requiresPasskey ? 'Yes' : 'No'}</p></>)}
    </div>
  </>
}

export default RolesPage
