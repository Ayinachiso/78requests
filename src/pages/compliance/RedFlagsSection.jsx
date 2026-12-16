import { useCallback, useEffect, useState } from 'react'
import { Button, ChoiceChip, Field, Modal, Notice, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { complianceApi } from '../../services/complianceApi.js'
import FeedbackToast from '../../components/FeedbackToast.jsx'

const dateTime = (value) => value ? new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'
const sameId = (left, right) => Boolean(left && right && String(left).toLowerCase() === String(right).toLowerCase())
const statuses = [
  { value: 'Open', label: 'Open alerts' },
  { value: 'Dismissed', label: 'Dismissed' },
  { value: 'Finding', label: 'Turned into findings' },
]

export default function RedFlagsSection({ onOpenFinding, currentUser }) {
  const [rules, setRules] = useState([])
  const [alerts, setAlerts] = useState([])
  const [status, setStatus] = useState('Open')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [action, setAction] = useState(null)
  const [reason, setReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const results = await Promise.allSettled([
      complianceApi.redFlagRules(),
      complianceApi.redFlags({ status }),
    ])
    const failures = []
    if (results[0].status === 'fulfilled') setRules(Array.isArray(results[0].value) ? results[0].value : [])
    else failures.push(results[0].reason?.message || 'Could not load red-flag rules.')
    if (results[1].status === 'fulfilled') setAlerts(Array.isArray(results[1].value) ? results[1].value : [])
    else failures.push(results[1].reason?.message || 'Could not load alerts.')
    if (failures.length) setError([...new Set(failures)].join(' '))
    setLoading(false)
  }, [status])

  useEffect(() => { load() }, [load])

  function openAction(nextAction) {
    setReason('')
    setError('')
    setAction(nextAction)
  }

  async function saveAction(event) {
    event.preventDefault()
    if (!action || reason.trim().length < 3) return
    setBusy(action.key)
    setError('')
    setNotice('')
    try {
      if (action.type === 'rule') {
        await complianceApi.setRedFlagRule(action.rule.code, action.isOn, reason.trim())
        setNotice(`“${action.rule.name}” is now ${action.isOn ? 'on' : 'off'}.`)
      } else {
        await complianceApi.dismissRedFlag(action.alert.id, reason.trim())
        setNotice('Alert dismissed and the reason recorded.')
      }
      setAction(null)
      await load()
    } catch (requestError) {
      setError(requestError.message || 'The change could not be saved.')
    } finally {
      setBusy('')
    }
  }

  async function turnIntoFinding(alert) {
    setBusy(`finding-${alert.id}`)
    setError('')
    setNotice('')
    try {
      const result = await complianceApi.redFlagToFinding(alert.id)
      setStatus('Finding')
      setNotice('Finding created from the alert. Review it and flag it to the Super Admin when ready.')
      await load()
      if (result?.findingId) onOpenFinding?.(result.findingId)
    } catch (requestError) {
      setError(requestError.message || 'The alert could not be turned into a finding.')
    } finally {
      setBusy('')
    }
  }

  return <section className="compliance-section compliance-redflags-section">
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} />
    <FeedbackToast message={loading && !rules.length ? 'Loading detection rules…' : ''} type="loading" duration={0} />
    <div className="compliance-section-heading">
      <div><h2>Suspicious activity</h2><p>Review alerts raised by the fixed rules. Rule changes take effect on the next check.</p></div>
      <Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button>
    </div>
    <Surface className="compliance-redflag-rules">
      <div className="compliance-redflag-heading"><div><b>Detection rules</b><small>Compliance can switch rules on or off. Their detection criteria are maintained by the backend.</small></div><StatusPill>{rules.filter((rule) => rule.isOn).length} on</StatusPill></div>
      <div className="compliance-redflag-rule-list">{rules.map((rule) => <article key={rule.code} className="compliance-redflag-rule">
        <div className="compliance-redflag-rule-copy"><span className={`compliance-severity is-${rule.severity?.toLowerCase()}`}>{rule.severity}</span><b>{rule.name}</b><small>{rule.description}</small><small>{rule.changedBy ? `Changed by ${rule.changedBy} · ${dateTime(rule.changedAt)}` : `Default: ${rule.onByDefault ? 'on' : 'off'}`}</small></div>
        <button type="button" className={`compliance-redflag-toggle${rule.isOn ? ' is-on' : ''}`} aria-pressed={rule.isOn} onClick={() => openAction({ type: 'rule', key: `rule-${rule.code}`, rule, isOn: !rule.isOn })}>{rule.isOn ? 'On' : 'Off'}</button>
      </article>)}</div>
    </Surface>

    <div className="compliance-section-heading compliance-redflag-alert-heading"><div><h3>Alerts</h3><p>Open alerts need review. Turning one into a finding keeps its audit evidence, subject and related requests linked.</p></div></div>
    <nav className="compliance-redflag-filters" aria-label="Red-flag alert status">{statuses.map((item) => <ChoiceChip key={item.value} active={status === item.value} onClick={() => setStatus(item.value)}>{item.label}</ChoiceChip>)}</nav>
    <div className="compliance-redflag-alert-list">
      {alerts.map((alert) => <article className="compliance-redflag-alert" key={alert.id}>
        <div className="compliance-redflag-alert-top"><span className={`compliance-severity is-${alert.severity?.toLowerCase()}`}>{alert.severity}</span><StatusPill>{alert.status}</StatusPill><time>{dateTime(alert.createdAt)}</time></div>
        <h4>{alert.title}</h4><p>{alert.details}</p>
        <div className="compliance-redflag-alert-meta"><span>{alert.subject ? `About ${alert.subject}` : 'Subject not identified'}</span><span>{alert.auditLogIds?.length || 0} audit entries</span><span>{alert.requestIds?.length || 0} related requests</span></div>
        {sameId(alert.subjectUserId, currentUser?.id) && <Notice tone="warning">This alert concerns your activity. Another Compliance team member must review it.</Notice>}
        {alert.dismissReason && <small className="compliance-redflag-dismiss-reason">Dismissal reason: {alert.dismissReason}</small>}
        {alert.status === 'Open' && !sameId(alert.subjectUserId, currentUser?.id) && <div className="compliance-redflag-alert-actions"><Button variant="secondary" onClick={() => openAction({ type: 'dismiss', key: `dismiss-${alert.id}`, alert })}>Dismiss</Button><Button onClick={() => turnIntoFinding(alert)} disabled={busy === `finding-${alert.id}`}>{busy === `finding-${alert.id}` ? 'Creating…' : 'Turn into finding'}</Button></div>}
        {alert.findingId && <Button variant="quiet" onClick={() => onOpenFinding?.(alert.findingId)}>Open linked finding</Button>}
      </article>)}
      {!loading && !alerts.length && <Surface className="compliance-empty-inline">{status === 'Open' ? 'No open red-flag alerts. New alerts will appear here.' : `No ${status.toLowerCase()} alerts in the history.`}</Surface>}
      {loading && !!alerts.length && <p className="compliance-loading" role="status">Refreshing alerts…</p>}
    </div>

    {action && <Modal title={action.type === 'rule' ? `${action.isOn ? 'Turn on' : 'Turn off'} ${action.rule.name}?` : 'Dismiss this alert?'} onClose={() => { if (!busy) setAction(null) }} footer={null}>
      <form className="compliance-form" onSubmit={saveAction}>
        <Notice>{action.type === 'rule' ? 'This change is recorded in the audit log and applies from the next scheduled check.' : 'Dismissal closes this alert and records why it was reviewed as not concerning.'}</Notice>
        <Field as="textarea" label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={1000} required rows={3} placeholder={action.type === 'rule' ? 'Why is this rule changing?' : 'Why is this alert being dismissed?'} style={{ padding: 12 }} />
        <div className="compliance-form-actions"><Button variant="secondary" type="button" onClick={() => setAction(null)} disabled={Boolean(busy)}>Cancel</Button><Button disabled={Boolean(busy) || reason.trim().length < 3}>{busy ? 'Saving…' : 'Save change'}</Button></div>
      </form>
    </Modal>}
  </section>
}
