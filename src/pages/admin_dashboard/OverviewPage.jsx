import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import MetricCard from '../../components/MetricCard.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { managementApi } from '../../services/managementApi.js'
import { auditApi } from '../../services/auditApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'

function OverviewPage({ onNavigate, onInvite, currentUser, refreshKey = 0 }) {
  const permissions = Array.isArray(currentUser?.permissions) ? currentUser.permissions : []
  const canManagePeople = permissions.includes('hr_access')
  const canManageWorkflow = permissions.includes('manage_roles') || permissions.includes('configure_workflow')
  const canViewActivity = permissions.includes('view_audit_logs')
  const canSubmitRequest = permissions.includes('submit_request')
  const canManageSettings = permissions.includes('manage_settings')
  const hasWorkspaceWork = canManagePeople || canManageWorkflow || canViewActivity || canManageSettings || canSubmitRequest
  const [people, setPeople] = useState([])
  const [activity, setActivity] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [counts, setCounts] = useState({ active: null, waiting: null, suspended: null })
  const [loading, setLoading] = useState(isApiConfigured())
  const [peopleError, setPeopleError] = useState('')
  const [activityError, setActivityError] = useState('')

  useEffect(() => {
    if (!isApiConfigured() || (!canManagePeople && !canViewActivity)) {
      setLoading(false)
      setPeople([])
      setActivity([])
      setPeopleError('')
      setActivityError('')
      return undefined
    }
    setLoading(true)
    let active = true
    const tasks = [
      ...(canManagePeople ? [
        managementApi.listUsers({ page: 1, pageSize: 100 }),
        ...['Active', 'Created', 'Invited', 'Suspended'].map((status) => managementApi.listUsers({ status, page: 1, pageSize: 1 })),
      ] : []),
      ...(canViewActivity ? [auditApi.list({ page: 1, pageSize: 5 })] : []),
    ]
    Promise.allSettled(tasks).then((results) => {
      if (!active) return
      let index = 0
      if (canManagePeople) {
        const [usersResult, activeResult, createdResult, invitedResult, suspendedResult] = results.slice(index, index += 5)
        if (usersResult.status === 'fulfilled') {
          const result = usersResult.value
          setPeople(Array.isArray(result?.items) ? result.items : Array.isArray(result) ? result : [])
          setTotalCount(result?.totalCount ?? result?.items?.length ?? result?.length ?? 0)
          setPeopleError('')
        } else setPeopleError(usersResult.reason?.message || 'Team information could not be loaded.')
        if (activeResult.status === 'fulfilled') setCounts((current) => ({ ...current, active: activeResult.value?.totalCount ?? activeResult.value?.items?.length ?? 0 }))
        if (createdResult.status === 'fulfilled' && invitedResult.status === 'fulfilled') setCounts((current) => ({ ...current, waiting: (createdResult.value?.totalCount ?? createdResult.value?.items?.length ?? 0) + (invitedResult.value?.totalCount ?? invitedResult.value?.items?.length ?? 0) }))
        if (suspendedResult.status === 'fulfilled') setCounts((current) => ({ ...current, suspended: suspendedResult.value?.totalCount ?? suspendedResult.value?.items?.length ?? 0 }))
      }
      if (canViewActivity) {
        const auditResult = results[index]
        if (auditResult.status === 'fulfilled') {
          setActivity(Array.isArray(auditResult.value?.items) ? auditResult.value.items : [])
          setActivityError('')
        } else setActivityError(auditResult.reason?.message || 'Activity could not be loaded.')
      }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [canManagePeople, canViewActivity, currentUser?.id, refreshKey])

  const followUps = people.filter((person) => ['Created', 'Invited', 'Suspended'].includes(person.status)).slice(0, 4)
  const name = currentUser?.fullName || currentUser?.name || currentUser?.email || ''
  const dashboardTitle = canManagePeople ? 'People and access' : canManageWorkflow ? 'Roles and workflow' : canViewActivity ? 'Recent activity' : canManageSettings ? 'Workspace settings' : 'Workspace requests'
  const dashboardDescription = canManagePeople
    ? 'Onboard people, keep roles up to date, and make sure requests reach the right approvers.'
    : canManageWorkflow
      ? 'Review the roles and approval routes available to your department.'
      : canViewActivity
        ? 'Review actions recorded in the workspace audit log.'
        : canManageSettings
          ? 'Manage the settings available to your workspace.'
          : 'Create and follow your requests.'

  return <>
    <FeedbackToast message={peopleError || activityError} type="error" onClose={() => { setPeopleError(''); setActivityError('') }} />
    <PageHeader
      eyebrow={dashboardTitle}
      title={name ? `Good morning, ${name.split(' ')[0]}` : dashboardTitle}
      description={dashboardDescription}
      actions={<div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {canSubmitRequest && <button type="button" onClick={() => onNavigate('admin', 'make-request')} style={styles.secondaryButton}>Make a request</button>}
        {canManageSettings && <button type="button" onClick={() => onNavigate('admin', 'settings')} style={styles.secondaryButton}>Settings</button>}
        {canManagePeople && <button type="button" onClick={onInvite} style={styles.button}>Invite team member</button>}
      </div>}
    />

    {canManagePeople && <div className="workspace-grid-four admin-metrics" style={{ ...styles.gridFour, marginBottom: 18 }}>
      <MetricCard label="Everyone" value={loading ? '—' : totalCount} icon="users" onClick={() => onNavigate('admin', 'users')} />
      <MetricCard label="Active" value={loading || counts.active === null ? '—' : counts.active} icon="check" onClick={() => onNavigate('admin', 'users')} tint="var(--status-ok-bg)" />
      <MetricCard label="Waiting to join" value={loading || counts.waiting === null ? '—' : counts.waiting} icon="activity" onClick={() => onNavigate('admin', 'users')} tint="var(--status-warn-bg)" />
      <MetricCard label="Suspended" value={loading || counts.suspended === null ? '—' : counts.suspended} icon="lock" onClick={() => onNavigate('admin', 'users')} tint="var(--status-muted-bg)" />
    </div>}

    <div className="admin-dashboard-grid">
      {canManagePeople && <Panel className="admin-focus-panel">
        <div className="admin-panel-heading">
          <div><h2>People to follow up with</h2><p>Keep onboarding moving and access current.</p></div>
          <button type="button" onClick={() => onNavigate('admin', 'users')} style={styles.secondaryButton}>See everyone</button>
        </div>
        {loading ? <p className="finance-empty-state">Loading people from the API…</p> : peopleError ? <p className="finance-empty-state">People could not be loaded.</p> : followUps.length ? <div className="admin-followup-list">
          {followUps.map((person) => <div className="admin-followup-row" key={person.id}>
            <span className="admin-person-avatar" aria-hidden="true">{(person.fullName || person.name || person.email || '?').split(/[\s@.]+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
            <span className="admin-followup-copy"><b>{person.fullName || person.name || person.email}</b><small>{person.email}</small></span>
            <span className={`admin-status admin-status-${String(person.status || '').toLowerCase()}`}>{person.status}</span>
          </div>)}
        </div> : <p className="finance-empty-state">No people need follow-up right now.</p>}
      </Panel>}

      {canManageWorkflow && <Panel className="admin-focus-panel admin-workflow-panel">
        <h2>Roles and approval routes</h2>
        <p>Review the company roles and request workflow configured in the workspace.</p>
        <button type="button" onClick={() => onNavigate('admin', 'workflow')} style={styles.button}>Review roles and workflow</button>
      </Panel>}

      {canViewActivity && <Panel className="admin-focus-panel">
        <div className="admin-panel-heading">
          <div><h2>Recent activity</h2><p>Actions recorded by the service.</p></div>
        </div>
        {activityError ? <p className="finance-empty-state">Activity could not be loaded.</p> : activity.length ? activity.map((entry) => <div className="admin-followup-row" key={entry.id}>
          <span className="admin-followup-copy"><b>{String(entry.action || '').replace(/([a-z])([A-Z])/g, '$1 $2')}</b><small>{entry.actorName || entry.actorEmail || ''}{entry.createdAt ? ` · ${new Date(entry.createdAt).toLocaleString()}` : ''}</small></span>
        </div>) : <p className="finance-empty-state">{loading ? 'Loading activity from the API…' : 'No activity has been recorded yet.'}</p>}
      </Panel>}

      {!canManagePeople && !canManageWorkflow && !canViewActivity && (canManageSettings || canSubmitRequest) && <Panel className="admin-focus-panel admin-workflow-panel">
        <h2>{canManageSettings ? 'Workspace settings' : 'Your requests'}</h2>
        <p>{canManageSettings ? 'Open the settings available to your account.' : 'Start a request and follow its progress from your request list.'}</p>
        {canManageSettings && <button type="button" onClick={() => onNavigate('admin', 'settings')} style={styles.button}>Open settings</button>}
        {canSubmitRequest && <button type="button" onClick={() => onNavigate('admin', 'make-request')} style={styles.secondaryButton}>Make a request</button>}
      </Panel>}
      {!hasWorkspaceWork && <Panel className="admin-focus-panel admin-workflow-panel"><h2>Dashboard access</h2><p>Your account does not currently have a workspace page permission. Ask your Super Admin to review your access.</p></Panel>}
    </div>
  </>
}

export default OverviewPage
