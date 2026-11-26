import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import MetricCard from '../../components/MetricCard.jsx'
import Icon from '../../components/Icon.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'
import { people } from '../../data/superAdminDemoData.js'

const activeCount = people.filter((person) => person.status === 'Active').length
const waitingCount = people.filter((person) => ['Created', 'Invited'].includes(person.status)).length
const suspendedCount = people.filter((person) => person.status === 'Suspended').length

function OverviewPage({ onNavigate }) {
  const go = (page) => onNavigate('admin', page)

  return <>
    <PageHeader
      eyebrow="Admin · People and access"
      title="Your team, ready to work"
      description="Onboard people, keep roles up to date, and make sure requests reach the right approvers."
      actions={<button type="button" onClick={() => go('people')} style={styles.button}><Icon name="plus" size={17} />Manage team</button>}
    />

    <div className="workspace-grid-four admin-metrics" style={{ ...styles.gridFour, marginBottom: 18 }}>
      <MetricCard label="Everyone" value={people.length} icon="users" onClick={() => go('people')} />
      <MetricCard label="Active" value={activeCount} icon="check" onClick={() => go('people')} tint="var(--status-ok-bg)" />
      <MetricCard label="Waiting to join" value={waitingCount} icon="activity" onClick={() => go('people')} tint="var(--status-warn-bg)" />
      <MetricCard label="Suspended" value={suspendedCount} icon="lock" onClick={() => go('people')} tint="var(--status-muted-bg)" />
    </div>

    <div className="admin-dashboard-grid">
      <Panel className="admin-focus-panel">
        <div className="admin-panel-heading">
          <div><h2>People to follow up with</h2><p>Keep onboarding moving and access current.</p></div>
          <button type="button" onClick={() => go('people')} style={styles.secondaryButton}>See everyone</button>
        </div>
        <div className="admin-followup-list">
          {people.filter((person) => ['Created', 'Invited', 'Suspended'].includes(person.status)).slice(0, 4).map((person) => <div className="admin-followup-row" key={person.id}>
            <span className="admin-person-avatar" aria-hidden="true">{person.name.split(' ').map((name) => name[0]).slice(0, 2).join('')}</span>
            <span className="admin-followup-copy"><b>{person.name}</b><small>{person.email}</small></span>
            <span className={`admin-status admin-status-${person.status.toLowerCase()}`}>{person.status === 'Created' ? 'Invite needed' : person.status}</span>
          </div>)}
        </div>
      </Panel>

      <Panel className="admin-focus-panel admin-workflow-panel">
        <span className="admin-feature-icon"><Icon name="roles" size={20} /></span>
        <h2>Roles and approval routes</h2>
        <p>Give people the access their job needs, then keep approval paths aligned with the team structure.</p>
        <div className="admin-role-chips"><span>Employee · submit requests</span><span>Approver · review assigned requests</span><span>Finance · pay approved requests</span></div>
        <button type="button" onClick={() => go('workflow')} style={styles.button}>Review roles & workflow <Icon name="arrow" size={16} /></button>
      </Panel>

      <Panel className="admin-boundary-note">
        <span className="admin-boundary-mark"><Icon name="lock" size={18} /></span>
        <div><b>Company administration</b><p>Admins manage people and day-to-day workflows. Super Admin keeps control of top-level company security and system access.</p></div>
      </Panel>
    </div>
  </>
}

export default OverviewPage
