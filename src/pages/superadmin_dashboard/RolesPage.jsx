import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import Icon from '../../components/Icon.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { departments as demoDepartments, roles as demoRoles } from '../../data/superAdminDemoData.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'

const tabs = ['Organisation', 'Permissions', 'Approval rules', 'Delegation', 'Security']
const capabilities = ['Submit requests', 'Approve, reject or return', 'Final approval', 'Process payments', 'Manage people', 'Configure workflow', 'View audit log']
const permissionCodes = ['submit_request', 'approve_requests', 'final_approval', 'process_payments', 'manage_users', 'configure_workflow', 'view_audit_logs']

function RolesPage({ onAction, scope = 'superadmin' }) {
  const [activeTab, setActiveTab] = useState('Organisation')
  const [selectedDepartment, setSelectedDepartment] = useState(demoDepartments[0])
  const [apiDepartments, setApiDepartments] = useState([])
  const [apiRoles, setApiRoles] = useState([])
  const [apiError, setApiError] = useState('')
  const departmentItems = isApiConfigured() ? apiDepartments : demoDepartments.map((name) => ({ id: name, name }))
  const roleItems = isApiConfigured() ? apiRoles : demoRoles.map((name) => ({ id: name, name, permissions: [] }))
  const visibleTabs = scope === 'admin' ? tabs.filter((tab) => tab !== 'Security') : tabs
  const visibleRoles = scope === 'admin'
    ? [...roleItems.filter((role) => !role.name.toLowerCase().replace(/[^a-z]/g, '').includes('superadmin')),
      ...(roleItems.some((role) => role.name.toLowerCase() === 'admin') ? [] : [{ id: 'demo-admin', name: 'Admin', permissions: [] }])]
    : roleItems
  const [enabled, setEnabled] = useState({ 'Two-step verification': true, 'Require Face ID for final approvals': true, 'Notify approvers when requests are waiting': true })

  useEffect(() => {
    if (!isApiConfigured()) return undefined
    let active = true
    Promise.allSettled([managementApi.listDepartments(), managementApi.listRoles()]).then(([departmentResult, roleResult]) => {
      if (!active) return
      const failures = []
      if (departmentResult.status === 'fulfilled') {
        setApiDepartments(departmentResult.value || [])
        setSelectedDepartment((current) => departmentResult.value?.some((item) => item.name === current) ? current : departmentResult.value?.[0]?.name || '')
      } else failures.push(departmentResult.reason?.message || 'Could not load departments.')
      if (roleResult.status === 'fulfilled') setApiRoles(roleResult.value || [])
      else failures.push(roleResult.reason?.message || 'Could not load roles.')
      setApiError(failures.join(' '))
    })
    return () => { active = false }
  }, [])

  return (
    <>
      <PageHeader title="Roles & workflow" description={scope === 'admin' ? 'Manage team roles and request routing. Company-wide security settings remain with Super Admin.' : 'Set up departments, permissions, and how requests move through approval.'} />
      {apiError && <p role="alert" style={{ margin: '0 0 14px', padding: '11px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-text)', fontSize: 12 }}>{apiError}</p>}
      <div role="tablist" aria-label="Roles and workflow settings" style={{ display: 'flex', gap: 5, overflowX: 'auto', marginBottom: 16, padding: 5, border: '1px solid var(--line)', borderRadius: 999, background: 'var(--line-soft)' }}>{visibleTabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} style={{ minHeight: 38, padding: '0 15px', border: 0, borderRadius: 999, background: activeTab === tab ? 'var(--ink)' : 'transparent', color: activeTab === tab ? 'var(--on-inverse)' : 'var(--muted)', font: 'inherit', fontSize: 12, fontWeight: 650, cursor: 'pointer', whiteSpace: 'nowrap' }}>{tab}</button>)}</div>

      {activeTab === 'Organisation' && <div style={styles.gridTwo}>
        <Panel>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}><div><h2 style={{ margin: 0, fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Departments</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 12 }}>Group people into teams.</p></div><button type="button" onClick={() => onAction('Create department')} style={{ ...styles.secondaryButton, minHeight: 36, padding: '0 12px' }}><Icon name="plus" size={16} />New</button></div>
          {departmentItems.map((department) => <button key={department.id} type="button" onClick={() => setSelectedDepartment(department.name)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '12px 10px', border: 0, borderTop: '1px solid var(--line-soft)', borderRadius: 0, background: selectedDepartment === department.name ? 'var(--app-bg)' : 'transparent', color: 'var(--ink)', textAlign: 'left', font: 'inherit', cursor: 'pointer' }}><span><b style={{ display: 'block', fontSize: 13 }}>{department.name}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{isApiConfigured() ? 'Active department' : `${[8, 6, 4, 3][departmentItems.indexOf(department)]} people`}</span></span><Icon name="chevron" size={17} color="var(--quiet-ink)" /></button>)}
        </Panel>
        <Panel>
          {isApiConfigured() ? <><h2 style={{ margin: 0, fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>{selectedDepartment || 'Department'} reporting</h2><p style={{ color: 'var(--muted)', fontSize: 12, lineHeight: 1.6 }}>Reporting relationships are assigned on each user profile. Department approval routes and delegates are not available in the current API.</p></> : <><div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}><div><h2 style={{ margin: 0, fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>{selectedDepartment} reporting line</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 12 }}>Requests move up this line for approval.</p></div><button type="button" onClick={() => onAction('Edit reporting line')} style={{ ...styles.secondaryButton, minHeight: 36 }}>Edit line</button></div><ol style={{ display: 'grid', gap: 0, margin: '18px 0 0', padding: 0, listStyle: 'none' }}>{['Team Lead', 'Staff Engineer', 'Head of Engineering', 'CTO', 'COO · final approval', 'Finance · payment'].map((name, index) => <li key={name} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 47 }}><span style={{ display: 'grid', width: 28, height: 28, placeItems: 'center', borderRadius: 10, background: index === 5 ? 'var(--status-ok-bg)' : 'var(--status-lavender-bg)', color: 'var(--status-lavender-fg)', fontSize: 11, fontWeight: 750 }}>{index + 1}</span><span style={{ flex: 1, fontSize: 12, fontWeight: 650 }}>{name}</span>{index === 5 && <StatusBadge>Payment</StatusBadge>}</li>)}</ol></>}
        </Panel>
      </div>}

      {activeTab === 'Permissions' && <Panel><h2 style={{ margin: '0 0 4px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Role permissions</h2><p style={{ margin: '0 0 15px', color: 'var(--muted)', fontSize: 12 }}>{isApiConfigured() ? 'Permissions from the API. Editing role permissions is not available yet.' : 'Choose which actions each role can perform.'}</p><div className="dashboard-table-scroll"><table style={styles.table}><thead><tr><th style={styles.th}>Role</th>{capabilities.map((item) => <th key={item} style={{ ...styles.th, minWidth: 112 }}>{item}</th>)}</tr></thead><tbody>{visibleRoles.map((role) => <tr key={role.id}><td style={{ ...styles.td, fontWeight: 650, whiteSpace: 'nowrap' }}>{role.name}</td>{capabilities.map((capability, capIndex) => { const roleKey = role.name.toLowerCase().replace(/[^a-z]/g, ''); const checked = isApiConfigured() ? role.permissions?.includes(permissionCodes[capIndex]) : capIndex === 0 || (capIndex === 1 && /approver|lead|engineer|cto|coo|admin/.test(roleKey)) || (capIndex === 2 && /cto|coo|superadmin/.test(roleKey)) || (capIndex === 3 && /finance|superadmin/.test(roleKey)) || (capIndex === 4 && /admin|superadmin/.test(roleKey)) || (capIndex === 5 && /admin|superadmin/.test(roleKey)) || (capIndex === 6 && /superadmin/.test(roleKey)); return <td key={capability} style={{ ...styles.td, textAlign: 'center' }}>{checked ? <Icon name="check" size={17} color="var(--accent)" /> : <span aria-label="Not allowed" style={{ color: 'var(--disabled-ink)' }}>—</span>}</td> })}</tr>)}</tbody></table></div></Panel>}

      {activeTab === 'Approval rules' && <div style={styles.gridTwo}><Panel><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}><div><h2 style={{ margin: '0 0 4px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Request approval rules</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 12 }}>Routes are based on category and approved monetary thresholds.</p></div><StatusBadge>Needs configuration</StatusBadge></div><div style={{ marginTop: 16, padding: 15, border: '1px solid var(--line)', borderRadius: 15, background: 'var(--app-bg)' }}><b style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>No approved categories or thresholds yet</b><p style={{ margin: 0, color: 'var(--muted)', fontSize: 12, lineHeight: 1.6 }}>The PRD lists stationery, maintenance, and IT equipment as examples. The final category list and monetary limits still need approval, so this screen does not apply example values as policy.</p></div><button type="button" onClick={() => onAction('Configure approval rules')} style={{ ...styles.button, marginTop: 15 }}>Configure rules</button></Panel><Panel><h2 style={{ margin: '0 0 8px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Workflow safeguards</h2>{['The system selects the approvers from the configured rules.', 'A rejection stops the remaining approval route.', 'Rejected requests require a reason and are recorded in the audit log.', 'The mandatory final approver cannot be skipped by availability rules.'].map((rule) => <p key={rule} style={{ display: 'flex', gap: 9, margin: 0, padding: '10px 0', borderTop: '1px solid var(--line-soft)', fontSize: 12, lineHeight: 1.5 }}><Icon name="check" size={16} color="var(--accent)" /><span>{rule}</span></p>)}</Panel></div>}

      {activeTab === 'Delegation' && <Panel><div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}><div><h2 style={{ margin: '0 0 4px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Delegated approvals</h2><p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>Alternates and bypass rules must be formally approved.</p></div><StatusBadge>Needs configuration</StatusBadge></div>{['Team Lead', 'Staff Engineer', 'Head of Engineering', 'CTO', 'COO · final approver'].map((role) => <div key={role} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 0', borderTop: '1px solid var(--line-soft)' }}><span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 12 }}>{role}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{role.startsWith('COO') ? 'Final approval is mandatory' : 'No approved alternate configured'}</span></span><StatusBadge>{role.startsWith('COO') ? 'Required' : 'Needs configuration'}</StatusBadge></div>)}</Panel>}

      {activeTab === 'Security' && <Panel><h2 style={{ margin: '0 0 4px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Security settings</h2><p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 12 }}>{isApiConfigured() ? 'Preview controls only. These changes do not update backend security policy; MFA settings are not available in the current API.' : 'Keep sign-in and approvals protected.'}</p>{[['Two-step verification', 'Require a second step when people sign in.'], ['Require Face ID for final approvals', 'Confirm high-impact decisions on a trusted device.'], ['Notify approvers when requests are waiting', 'Send a reminder after 5 days.']].map(([label, description]) => <div key={label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '14px 0', borderTop: '1px solid var(--line-soft)' }}><span><b style={{ display: 'block', fontSize: 13 }}>{label}</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>{description}</span></span><button type="button" role="switch" aria-checked={Boolean(enabled[label])} onClick={() => setEnabled({ ...enabled, [label]: !enabled[label] })} style={{ width: 46, height: 27, flex: '0 0 auto', padding: 3, border: 0, borderRadius: 999, background: enabled[label] ? 'var(--accent)' : 'var(--switch-off)', cursor: 'pointer' }}><span style={{ display: 'block', width: 21, height: 21, marginLeft: enabled[label] ? 19 : 0, borderRadius: '50%', background: 'var(--surface)', transition: 'margin .15s ease' }} /></button></div>)}</Panel>}
    </>
  )
}

export default RolesPage
