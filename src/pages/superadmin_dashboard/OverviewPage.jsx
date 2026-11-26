import { useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import Panel from '../../components/Panel.jsx'
import MetricCard from '../../components/MetricCard.jsx'
import Icon from '../../components/Icon.jsx'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'

const setupSteps = [
  ['Departments', '9 ready from Bank 78', 'Done'],
  ['Reporting lines', 'Who reports to whom', 'To do'],
  ['Permissions', 'Who can do what', 'To do'],
  ['Delegation', 'Alternates when approvers are away', 'To do'],
  ['Approval rules', 'Amount limits and routes', 'To do'],
  ['Invite team members', 'Nobody invited yet', 'To do'],
  ['Team members join', 'Once invitations are accepted', 'To do'],
]

function OverviewPage({ onNavigate, onAction }) {
  const [installHint, setInstallHint] = useState(() => {
    try { return window.localStorage.getItem('78requests-install-hint-dismissed') !== 'true' } catch { return true }
  })
  const dismissInstallHint = () => {
    setInstallHint(false)
    try { window.localStorage.setItem('78requests-install-hint-dismissed', 'true') } catch { /* The hint can still be dismissed for this visit. */ }
  }
  const completedSteps = setupSteps.filter(([, , state]) => state === 'Done').length

  return (
    <>
      <PageHeader
        eyebrow="Super Admin"
        title="Good morning, Sade"
        description="Bank 78’s departments are ready. Invite your team, then set who reports to whom."
        actions={<><button type="button" onClick={() => onAction('Invite team member')} style={styles.button}><Icon name="plus" size={17} />Invite team member</button><button type="button" onClick={() => onAction('Make a request')} style={styles.secondaryButton}><Icon name="requests" size={17} />Make a request</button></>}
      />

      {installHint && <section role="note" aria-label="Install 78 Requests" style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18, padding: '16px 20px', borderRadius: 20, background: 'var(--mint-soft)' }}>
        <span style={{ display: 'grid', flex: '0 0 auto', width: 44, height: 44, placeItems: 'center', borderRadius: '50%', background: 'var(--mint)' }}><Icon name="plus" size={22} /></span>
        <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14 }}>Add 78 Requests to your home screen</b><span style={{ display: 'block', marginTop: 5, fontSize: 12, lineHeight: 1.6 }}>1. iPhone: tap Share, then “Add to Home Screen”<br />2. Android: tap the menu, then “Install app”</span></div>
        <button type="button" onClick={dismissInstallHint} style={{ ...styles.secondaryButton, minHeight: 36, padding: '0 16px', boxShadow: '0 4px 12px rgba(20,20,20,.08)' }}>Got it</button>
      </section>}

      <div className="workspace-grid-four" style={{ ...styles.gridFour, marginBottom: 18 }}>
        <MetricCard className="metric-everyone" label="Everyone" value="1" icon="users" onClick={() => onNavigate('users')} />
        <MetricCard className="metric-active" label="Active" value="1" icon="check" onClick={() => onNavigate('users')} tint="var(--status-ok-bg)" />
        <MetricCard className="metric-waiting" label="Waiting to join" value="0" icon="activity" onClick={() => onNavigate('users')} tint="var(--status-lavender-bg)" />
        <MetricCard className="metric-suspended" label="Suspended" value="0" icon="lock" onClick={() => onNavigate('users')} tint="var(--status-warn-bg)" />
      </div>

      <div style={{ display: 'grid', gap: 16 }}>
        <Panel className="setup-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}><div><h2 style={{ margin: 0, fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Set up 78 Requests</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 12 }}>Seven steps from an empty system to people signing in.</p></div><span style={{ color: 'var(--muted)', fontSize: 12, whiteSpace: 'nowrap' }}>{completedSteps} of 7 done</span></div>
          <div role="progressbar" aria-label="Workspace setup" aria-valuemin={0} aria-valuemax={7} aria-valuenow={completedSteps} style={{ height: 5, overflow: 'hidden', marginBottom: 12, borderRadius: 999, background: 'var(--line-soft)' }}><div style={{ width: `${completedSteps / 7 * 100}%`, height: '100%', borderRadius: 999, background: 'var(--mint)' }} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 2 }}>{setupSteps.map(([title, detail, state], index) => <button key={title} type="button" onClick={() => onAction(title)} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, padding: '10px 8px', border: 0, borderRadius: 12, background: 'transparent', color: 'var(--ink)', textAlign: 'left', font: 'inherit', cursor: 'pointer' }}><span style={{ display: 'grid', flex: '0 0 auto', width: 30, height: 30, placeItems: 'center', borderRadius: 10, background: state === 'Done' ? '#171717' : 'var(--status-muted-bg)', color: state === 'Done' ? '#fff' : 'var(--ink)', fontSize: 11, fontWeight: 700 }}>{state === 'Done' ? <Icon name="check" size={15} /> : index + 1}</span><span style={{ minWidth: 0, flex: 1 }}><b style={{ display: 'block', fontSize: 12 }}>{title}</b><span style={{ color: 'var(--muted)', fontSize: 11, lineHeight: 1.4 }}>{detail}</span></span><span style={{ flex: '0 0 auto', padding: '4px 9px', borderRadius: 999, background: state === 'Done' ? 'var(--status-ok-bg)' : 'var(--status-muted-bg)', color: 'var(--muted)', fontSize: 10, fontWeight: 650 }}>{state}</span></button>)}</div>
        </Panel>

        <Panel className="attention-panel">
          <h2 style={{ margin: '0 0 12px', fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}>Needs your attention</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><span style={{ display: 'grid', width: 40, height: 40, flex: '0 0 auto', placeItems: 'center', borderRadius: '50%', background: 'var(--mint)' }}><Icon name="check" size={20} /></span><div style={{ minWidth: 180, flex: 1 }}><b style={{ display: 'block', fontSize: 13 }}>Nothing needs your attention yet</b><span style={{ color: 'var(--muted)', fontSize: 12 }}>When you invite people, anyone waiting to join will show up here.</span></div><button type="button" onClick={() => onAction('Invite team member')} style={styles.button}>Invite team member</button></div>
        </Panel>

        <Panel>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}><h2 style={{ display: 'flex', alignItems: 'center', gap: 7, margin: 0, fontFamily: 'Sora, Inter, sans-serif', fontSize: 18 }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--ink)' }} />Live activity</h2><button type="button" onClick={() => onNavigate('audit')} style={styles.secondaryButton}>See everything</button></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(75px, .3fr) minmax(0, 2fr) auto', alignItems: 'center', gap: 12, padding: '13px 8px 2px', borderTop: '1px solid var(--line-soft)' }}><span style={{ color: 'var(--muted)', fontSize: 11 }}>Just now</span><div style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 12, lineHeight: 1.45 }}>Completed account setup. Password set and two-step verification turned on</b><span style={{ color: 'var(--muted)', fontSize: 11 }}>Sade Ogunleye · Super Admin</span></div><span style={{ padding: '4px 10px', borderRadius: 999, background: 'var(--status-ok-bg)', color: 'var(--status-ok-fg)', fontSize: 10, fontWeight: 700 }}>• Setup</span></div>
        </Panel>
      </div>
    </>
  )
}

export default OverviewPage
