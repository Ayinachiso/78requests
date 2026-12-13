import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import MetricCard from '../../components/MetricCard.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { managementApi } from '../../services/managementApi.js'
import { auditApi } from '../../services/auditApi.js'
import { isApiConfigured } from '../../services/apiClient.js'

function OverviewPage({ onNavigate, onInvite, currentUser, refreshKey = 0 }) {
  const [people, setPeople] = useState([])
  const [activity, setActivity] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [counts, setCounts] = useState({ active: null, waiting: null, suspended: null })
  const [loading, setLoading] = useState(isApiConfigured())
  const [peopleError, setPeopleError] = useState('')
  const [activityError, setActivityError] = useState('')

  useEffect(() => {
    if (!isApiConfigured()) { setLoading(false); return undefined }
    setLoading(true)
    let active = true
    Promise.allSettled([
      managementApi.listUsers({ page: 1, pageSize: 100 }),
      ...['Active', 'Created', 'Invited', 'Suspended'].map((status) => managementApi.listUsers({ status, page: 1, pageSize: 1 })),
      auditApi.list({ page: 1, pageSize: 5 }),
    ]).then(([usersResult, activeResult, createdResult, invitedResult, suspendedResult, auditResult]) => {
      if (!active) return
      if (usersResult.status === 'fulfilled') {
        const result = usersResult.value
        setPeople(Array.isArray(result?.items) ? result.items : Array.isArray(result) ? result : [])
        setTotalCount(result?.totalCount ?? result?.items?.length ?? result?.length ?? 0)
        setPeopleError('')
      } else setPeopleError(usersResult.reason?.message || 'Team information could not be loaded.')
      if (activeResult.status === 'fulfilled') setCounts((current) => ({ ...current, active: activeResult.value?.totalCount ?? activeResult.value?.items?.length ?? 0 }))
      if (createdResult.status === 'fulfilled' && invitedResult.status === 'fulfilled') setCounts((current) => ({ ...current, waiting: (createdResult.value?.totalCount ?? createdResult.value?.items?.length ?? 0) + (invitedResult.value?.totalCount ?? invitedResult.value?.items?.length ?? 0) }))
      if (suspendedResult.status === 'fulfilled') setCounts((current) => ({ ...current, suspended: suspendedResult.value?.totalCount ?? suspendedResult.value?.items?.length ?? 0 }))
      if (auditResult.status === 'fulfilled') {
        setActivity(Array.isArray(auditResult.value?.items) ? auditResult.value.items : [])
        setActivityError('')
      } else setActivityError(auditResult.reason?.message || 'Activity could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [currentUser?.id, refreshKey])

  const followUps = people.filter((person) => ['Created', 'Invited', 'Suspended'].includes(person.status)).slice(0, 4)
  const name = currentUser?.fullName || currentUser?.name || currentUser?.email || ''

  return <>
    <PageHeader
      eyebrow="Admin · People and access"
      title={name ? `Good morning, ${name.split(' ')[0]}` : 'People and access'}
      description="Onboard people, keep roles up to date, and make sure requests reach the right approvers."
      actions={<button type="button" onClick={onInvite} style={styles.button}>Invite team member</button>}
    />

    {peopleError && <p role="alert" style={{ margin: '0 0 14px', color: 'var(--error-text)', fontSize: 13 }}>{peopleError}</p>}
    <div className="workspace-grid-four admin-metrics" style={{ ...styles.gridFour, marginBottom: 18 }}>
      <MetricCard label="Everyone" value={loading ? '—' : totalCount} icon="users" onClick={() => onNavigate('admin', 'people')} />
      <MetricCard label="Active" value={loading || counts.active === null ? '—' : counts.active} icon="check" onClick={() => onNavigate('admin', 'people')} tint="var(--status-ok-bg)" />
      <MetricCard label="Waiting to join" value={loading || counts.waiting === null ? '—' : counts.waiting} icon="activity" onClick={() => onNavigate('admin', 'people')} tint="var(--status-warn-bg)" />
      <MetricCard label="Suspended" value={loading || counts.suspended === null ? '—' : counts.suspended} icon="lock" onClick={() => onNavigate('admin', 'people')} tint="var(--status-muted-bg)" />
    </div>

    <div className="admin-dashboard-grid">
      <Panel className="admin-focus-panel">
        <div className="admin-panel-heading">
          <div><h2>People to follow up with</h2><p>Keep onboarding moving and access current.</p></div>
          <button type="button" onClick={() => onNavigate('admin', 'people')} style={styles.secondaryButton}>See everyone</button>
        </div>
        {loading ? <p className="finance-empty-state">Loading people from the API…</p> : peopleError ? <p className="finance-empty-state">People could not be loaded.</p> : followUps.length ? <div className="admin-followup-list">
          {followUps.map((person) => <div className="admin-followup-row" key={person.id}>
            <span className="admin-person-avatar" aria-hidden="true">{(person.fullName || person.name || person.email || '?').split(/[\s@.]+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
            <span className="admin-followup-copy"><b>{person.fullName || person.name || person.email}</b><small>{person.email}</small></span>
            <span className={`admin-status admin-status-${String(person.status || '').toLowerCase()}`}>{person.status}</span>
          </div>)}
        </div> : <p className="finance-empty-state">No people need follow-up right now.</p>}
      </Panel>

      <Panel className="admin-focus-panel admin-workflow-panel">
        <h2>Roles and approval routes</h2>
        <p>Review the company roles and request workflow configured in the workspace.</p>
        <button type="button" onClick={() => onNavigate('admin', 'workflow')} style={styles.button}>Review roles and workflow</button>
      </Panel>

      <Panel className="admin-focus-panel">
        <div className="admin-panel-heading">
          <div><h2>Recent activity</h2><p>Actions recorded by the service.</p></div>
        </div>
        {activityError ? <p className="finance-empty-state">Activity could not be loaded.</p> : activity.length ? activity.map((entry) => <div className="admin-followup-row" key={entry.id}>
          <span className="admin-followup-copy"><b>{String(entry.action || '').replace(/([a-z])([A-Z])/g, '$1 $2')}</b><small>{entry.actorName || entry.actorEmail || ''}{entry.createdAt ? ` · ${new Date(entry.createdAt).toLocaleString()}` : ''}</small></span>
        </div>) : <p className="finance-empty-state">{loading ? 'Loading activity from the API…' : 'No activity has been recorded yet.'}</p>}
      </Panel>
    </div>
  </>
}

export default OverviewPage
