import { dashboardStyles } from '../styles/dashboardStyles.js'
import Icon from './Icon.jsx'

function PageHeader({ title, description, actions, eyebrow }) {
  return (
    <header className="dashboard-page-header" style={dashboardStyles.pageHeader}>
      <div>
        {eyebrow && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 7, color: 'var(--teal)', fontSize: 11, fontWeight: 700 }}><Icon name="roles" size={13} />{eyebrow}</span>}
        <h1 className="dashboard-page-title" style={dashboardStyles.pageTitle}>{title}</h1>
        {description && <p style={dashboardStyles.subtitle}>{description}</p>}
      </div>
      {actions && <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>{actions}</div>}
    </header>
  )
}

export default PageHeader
