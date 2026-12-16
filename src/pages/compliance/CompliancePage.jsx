import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, ChoiceChip, Field, Modal, Notice, PageTitle, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { auditApi } from '../../services/auditApi.js'
import { complianceApi } from '../../services/complianceApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { workflowApi } from '../../services/workflowApi.js'
import RedFlagsSection from './RedFlagsSection.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import '../../styles/compliance.css'

const tabs = ['Activity', 'Reviews', 'Findings', 'Red flags', 'Payment holds']
const date = (value) => value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const dateTime = (value) => value ? new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'
const sameId = (left, right) => Boolean(left && right && String(left).toLowerCase() === String(right).toLowerCase())

function CompactMetric({ label, value, note, accent = false }) {
  return <div className={`compliance-metric${accent ? ' is-accent' : ''}`}><span>{label}</span><b>{value ?? '—'}</b>{note && <small>{note}</small>}</div>
}

function auditLabel(entry) {
  const subject = entry.requestCategory ? ` · ${entry.requestCategory}` : ''
  return `${entry.action}${subject}`
}

function parseIds(value) {
  return value.split(/[\s,;]+/).map((id) => id.trim()).filter(Boolean)
}

export default function CompliancePage({ mode = 'compliance', initialTab = 'Activity', currentUser }) {
  const superAdminView = mode === 'superadmin'
  const [activeTab, setActiveTab] = useState(initialTab)
  const [dashboard, setDashboard] = useState(null)
  const [reviews, setReviews] = useState(null)
  const [findings, setFindings] = useState([])
  const [holds, setHolds] = useState([])
  const [activity, setActivity] = useState([])
  const [activityCache, setActivityCache] = useState({})
  const [selectedAuditIds, setSelectedAuditIds] = useState([])
  const [selectedFinding, setSelectedFinding] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [loading, setLoading] = useState(isApiConfigured())
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [noteText, setNoteText] = useState('')
  const [resolution, setResolution] = useState('')
  const [holdRequestId, setHoldRequestId] = useState('')
  const [holdReason, setHoldReason] = useState('')
  const [liftReasons, setLiftReasons] = useState({})
  const [replyText, setReplyText] = useState('')
  const [showAllHolds, setShowAllHolds] = useState(false)
  const [findingStatus, setFindingStatus] = useState('Open')
  const [activityPage, setActivityPage] = useState(1)
  const [activityTotal, setActivityTotal] = useState(0)
  const [form, setForm] = useState({ title: '', description: '', severity: 'Medium', reviewId: '', holdRequestIds: '', subjectUserId: '' })

  const load = useCallback(async () => {
    if (!isApiConfigured()) { setLoading(false); return }
    setLoading(true)
    setError('')
    const results = await Promise.allSettled(superAdminView
      ? [complianceApi.flaggedFindings()]
      : [
        workflowApi.dashboard(),
        complianceApi.reviews(),
        complianceApi.findings({ status: findingStatus }),
        complianceApi.holds(showAllHolds ? false : true),
        auditApi.list({ page: activityPage, pageSize: 50 }),
      ])
    if (superAdminView) {
      if (results[0].status === 'fulfilled') setFindings(Array.isArray(results[0].value) ? results[0].value : [])
      else setError(results[0].reason?.message || 'Could not load flagged findings.')
    } else {
      const setters = [setDashboard, setReviews, setFindings, setHolds, (value) => {
        const items = value?.items || []
        setActivity(items)
        setActivityCache((current) => ({ ...current, ...Object.fromEntries(items.map((entry) => [entry.id, entry])) }))
        setActivityTotal(value?.totalCount || value?.total || 0)
      }]
      const failures = []
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') setters[index](result.value)
        else failures.push(result.reason?.message || 'Some compliance information could not be loaded.')
      })
      if (failures.length) setError([...new Set(failures)].join(' '))
    }
    setLoading(false)
  }, [activityPage, findingStatus, showAllHolds, superAdminView])

  useEffect(() => { load() }, [load])

  const activityItems = useMemo(() => activity.map((entry) => ({
    ...entry,
    id: entry.id ?? entry.auditLogId,
    actorName: entry.actorName || 'System',
  })), [activity])
  const selectedActors = useMemo(() => {
    const byId = new Map()
    selectedAuditIds.map((id) => activityCache[id]).filter((entry) => entry?.actorId).forEach((entry) => {
      byId.set(entry.actorId, entry.actorName || entry.actorEmail || 'Unknown person')
    })
    return [...byId.entries()].map(([id, name]) => ({ id, name }))
  }, [activityCache, selectedAuditIds])

  async function openFinding(finding) {
    setError(''); setNotice(''); setBusy('finding')
    try {
      const detail = superAdminView ? await complianceApi.flaggedFinding(finding.id) : await complianceApi.finding(finding.id)
      setSelectedFinding(detail)
    } catch (requestError) { setError(requestError.message || 'Could not load this finding.') }
    finally { setBusy('') }
  }

  async function recordReview(event) {
    event.preventDefault()
    setBusy('review'); setError(''); setNotice('')
    try {
      await complianceApi.recordReview(reviewNote.trim())
      setReviewNote(''); setNotice('The oldest outstanding period is now recorded as reviewed.'); await load()
    } catch (requestError) { setError(requestError.message || 'Could not record this review.') }
    finally { setBusy('') }
  }

  async function createFinding(event) {
    event.preventDefault()
    setBusy('create-finding'); setError(''); setNotice('')
    try {
      const created = await complianceApi.createFinding({
        title: form.title.trim(), description: form.description.trim(), severity: form.severity,
        auditLogIds: selectedAuditIds.map(Number).filter(Number.isFinite),
        reviewId: form.reviewId || null,
        holdRequestIds: parseIds(form.holdRequestIds),
        subjectUserId: form.subjectUserId || null,
      })
      setCreateOpen(false); setForm({ title: '', description: '', severity: 'Medium', reviewId: '', holdRequestIds: '', subjectUserId: '' })
      setSelectedAuditIds([]); setNotice(created.flaggedAt ? 'Finding created and flagged to the Super Admin.' : 'Finding recorded.'); await load()
      if (created?.id) await openFinding(created)
    } catch (requestError) { setError(requestError.message || 'Could not create this finding.') }
    finally { setBusy('') }
  }

  async function runFindingAction(action, key = 'finding-action') {
    if (!selectedFinding) return
    setBusy(key); setError(''); setNotice('')
    try {
      const detail = await action(selectedFinding.id)
      setSelectedFinding(detail)
      setNotice('Finding updated.')
      await load()
    } catch (requestError) { setError(requestError.message || 'Could not update this finding.') }
    finally { setBusy('') }
  }

  async function addFindingNote(event) {
    event.preventDefault()
    if (!noteText.trim()) return
    await runFindingAction((id) => complianceApi.addFindingNote(id, noteText.trim()), 'finding-note')
    setNoteText('')
  }

  async function resolveSelectedFinding(event) {
    event.preventDefault()
    await runFindingAction((id) => complianceApi.resolveFinding(id, resolution.trim()), 'finding-resolve')
    setResolution('')
  }

  async function flagSelectedFinding() {
    await runFindingAction((id) => complianceApi.flagFinding(id), 'finding-flag')
  }

  async function placeHold(event, findingId = null) {
    event.preventDefault()
    if (!holdRequestId.trim() || holdReason.trim().length < 3) { setError('Enter the request ID and a reason of at least 3 characters.'); return }
    setBusy('hold'); setError(''); setNotice('')
    try {
      await complianceApi.placeHold({ requestId: holdRequestId.trim(), findingId, reason: holdReason.trim() })
      setHoldRequestId(''); setHoldReason(''); setNotice('Payment hold placed. Finance has been notified.'); await load()
      if (findingId) setSelectedFinding(await complianceApi.finding(findingId))
    } catch (requestError) { setError(requestError.message || 'Could not place this hold.') }
    finally { setBusy('') }
  }

  async function liftHold(hold) {
    const reason = liftReasons[hold.id]?.trim()
    if (!reason || reason.length < 3) { setError('Add a reason of at least 3 characters before lifting a hold.'); return }
    setBusy(`lift-${hold.id}`); setError(''); setNotice('')
    try {
      await complianceApi.liftHold(hold.id, reason)
      setLiftReasons((current) => ({ ...current, [hold.id]: '' })); setNotice('Hold lifted. Finance has been notified.'); await load()
      if (selectedFinding) setSelectedFinding(await complianceApi.finding(selectedFinding.id))
    } catch (requestError) { setError(requestError.message || 'Could not lift this hold.') }
    finally { setBusy('') }
  }

  async function replyToFinding(event) {
    event.preventDefault()
    if (!selectedFinding || !replyText.trim()) return
    setBusy('reply'); setError(''); setNotice('')
    try {
      const updated = await complianceApi.replyToFinding(selectedFinding.id, replyText.trim())
      setSelectedFinding(updated); setReplyText(''); setNotice('Your reply was sent to Compliance.'); await load()
    } catch (requestError) { setError(requestError.message || 'Could not send your reply.') }
    finally { setBusy('') }
  }

  if (superAdminView) return <main className="compliance-page">
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} />
    <FeedbackToast message={loading ? 'Loading findings…' : ''} type="loading" duration={0} />
    <PageTitle eyebrow="Super Admin · Compliance" title="Findings shared with you" description="Read the concern, review the audit entries, and leave a response for Compliance." />
    {loading ? <Surface>Loading flagged findings…</Surface> : findings.length ? <div className="compliance-findings-list">{findings.map((finding) => <button type="button" className="compliance-finding-row" key={finding.id} onClick={() => openFinding(finding)}><span className={`compliance-severity is-${finding.severity?.toLowerCase()}`}>{finding.severity}</span><span><b>{finding.title}</b><small>{finding.aboutYou ? 'About your activity' : finding.about ? `Escalated about ${finding.about}` : 'Flagged finding'} · {dateTime(finding.flaggedAt)} · {finding.auditLogIds?.length || 0} linked audit entries</small></span><span aria-hidden="true">→</span></button>)}</div> : <Surface className="compliance-empty"><span className="compliance-empty-mark">✓</span><h2>No findings need your response</h2><p>When Compliance flags a finding, it will appear here with the related audit entries.</p></Surface>}
    {selectedFinding && <Modal title={selectedFinding.title} onClose={() => setSelectedFinding(null)} footer={null}><div className="compliance-detail-stack"><div className="compliance-detail-meta"><span className={`compliance-severity is-${selectedFinding.severity?.toLowerCase()}`}>{selectedFinding.severity}</span><StatusPill>{selectedFinding.status}</StatusPill></div><Notice>{selectedFinding.aboutYou ? 'This finding concerns your own activity.' : selectedFinding.about ? `This finding was escalated because it concerns ${selectedFinding.about}.` : 'This finding was escalated to you for review.'}</Notice><p className="compliance-prose">{selectedFinding.description}</p>{selectedFinding.resolution && <Notice>{selectedFinding.resolution}</Notice>}<div><b className="compliance-subhead">Related audit entries</b><p className="compliance-muted">Entry IDs: {(selectedFinding.auditLogIds || []).join(', ') || 'None linked'}</p></div><div className="compliance-note-list">{(selectedFinding.myReplies || []).map((reply) => <article key={reply.id}><b>You · {dateTime(reply.createdAt)}</b><p>{reply.text}</p></article>)}</div>{selectedFinding.status === 'Open' && <form className="compliance-form" onSubmit={replyToFinding}><Field as="textarea" label="Reply to Compliance" value={replyText} onChange={(event) => setReplyText(event.target.value)} rows={3} minLength={3} maxLength={2000} required placeholder="Share your response or context" style={{ padding: 12 }} /><Button disabled={busy === 'reply'}>{busy === 'reply' ? 'Sending…' : 'Send reply'}</Button></form>}</div></Modal>}
  </main>

  const metrics = dashboard?.compliance
  const isOwnFinding = sameId(selectedFinding?.subjectUserId, currentUser?.id)
  const selectedSubjectId = form.subjectUserId || (selectedActors.length === 1 ? selectedActors[0].id : '')
  const creatingOwnFinding = Boolean(currentUser?.id && selectedSubjectId && selectedSubjectId === currentUser.id)
  const tabButton = (tab) => <ChoiceChip key={tab} active={activeTab === tab} onClick={() => setActiveTab(tab)}>{tab}{tab === 'Reviews' && metrics?.reviewsDue ? ` · ${metrics.reviewsDue}` : ''}{tab === 'Findings' && metrics?.openFindings ? ` · ${metrics.openFindings}` : ''}{tab === 'Red flags' && metrics?.openRedFlags ? ` · ${metrics.openRedFlags}` : ''}{tab === 'Payment holds' && metrics?.activeHolds ? ` · ${metrics.activeHolds}` : ''}</ChoiceChip>
  return <main className="compliance-page">
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} />
    <FeedbackToast message={loading ? 'Refreshing compliance records…' : ''} type="loading" duration={0} />
    <PageTitle eyebrow="Compliance oversight" title="Compliance" description="Review Super Admin activity, record periodic checks, and track findings and payment holds." actions={<Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button>} />
    {metrics && <section className="compliance-metrics" aria-label="Compliance overview">
      <CompactMetric label="Review periods due" value={metrics.reviewsDue} note={metrics.reviewOverdue ? 'At least one period is overdue' : `Review cadence: ${metrics.frequency?.toLowerCase()}`} accent={Boolean(metrics.reviewOverdue)} />
      <CompactMetric label="Super Admin actions" value={metrics.superAdminActions} note={`Since ${date(metrics.periodStart)}`} />
      <CompactMetric label="Open red flags" value={metrics.openRedFlags} note="Alerts waiting for review" accent={Boolean(metrics.openRedFlags)} />
      <CompactMetric label="Open findings" value={metrics.openFindings} note={`${metrics.openHighFindings || 0} high severity`} />
      <CompactMetric label="Active payment holds" value={metrics.activeHolds} note="Finance actions paused" />
    </section>}
    <Surface className="compliance-workspace">
      <nav className="compliance-tabs" aria-label="Compliance sections">{tabs.map(tabButton)}</nav>

      {activeTab === 'Activity' && <section className="compliance-section">
        <div className="compliance-section-heading"><div><h2>Company activity</h2><p>Review the audit trail across the company. Select entries when raising a finding.</p></div><Button variant="primary" disabled={!selectedAuditIds.length} onClick={() => setCreateOpen(true)}>Raise finding{selectedAuditIds.length ? ` · ${selectedAuditIds.length}` : ''}</Button></div>
        {metrics && <Notice tone={metrics.reviewOverdue ? 'warning' : 'info'}>{metrics.breakGlassRuns || metrics.superAdminOwnRequests ? `${metrics.breakGlassRuns || 0} break-glass runs and ${metrics.superAdminOwnRequests || 0} Super Admin requests are included in the current review period.` : `Scheduled reviews cover Super Admin activity. This list shows the wider audit trail.`} {metrics.unreadAlerts ? `${metrics.unreadAlerts} unread activity alert${metrics.unreadAlerts === 1 ? '' : 's'}.` : ''}</Notice>}
        <div className="compliance-activity-list">{activityItems.map((entry) => <label className="compliance-activity-row" key={entry.id}><input type="checkbox" checked={selectedAuditIds.includes(entry.id)} onChange={(event) => setSelectedAuditIds((ids) => event.target.checked ? [...ids, entry.id] : ids.filter((id) => id !== entry.id))} /><span className="compliance-activity-copy"><b>{auditLabel(entry)}</b><span>{entry.actorName} · {entry.category || entry.group || entry.entityType} · {dateTime(entry.createdAt)}</span><small>{entry.entityType} · {entry.entityId}</small></span><span className="compliance-event-id">#{entry.id}</span></label>)}{!loading && !activityItems.length && <p className="compliance-empty-inline">{error ? 'Company activity could not be loaded.' : 'No company activity was returned.'}</p>}</div>
        {activityTotal > 50 && <div className="compliance-pagination"><Button variant="secondary" disabled={activityPage <= 1 || loading} onClick={() => setActivityPage((page) => Math.max(1, page - 1))}>Previous</Button><span>Page {activityPage} of {Math.max(1, Math.ceil(activityTotal / 50))}</span><Button variant="secondary" disabled={activityPage >= Math.ceil(activityTotal / 50) || loading} onClick={() => setActivityPage((page) => page + 1)}>Next</Button></div>}
      </section>}

      {activeTab === 'Reviews' && <section className="compliance-section">
        <div className="compliance-section-heading"><div><h2>Scheduled reviews</h2><p>Periods must be reviewed in order. Each review is kept in the audit trail.</p></div><span className="compliance-frequency">{reviews?.frequency || metrics?.frequency || '—'} cadence</span></div>
        {reviews?.overdue && <Notice tone="warning">A previous review period is overdue. Complete the oldest period first.</Notice>}
        <div className="compliance-period-list">{(reviews?.due || []).map((period, index) => <article key={period.periodStart} className={index === 0 ? 'is-next' : ''}><span className="compliance-period-index">{String(index + 1).padStart(2, '0')}</span><div><b>{date(period.periodStart)} – {date(period.periodEnd)}</b><small>{period.entries} audit entr{period.entries === 1 ? 'y' : 'ies'} to inspect</small></div><StatusPill>{index === 0 ? 'Next review' : 'Waiting'}</StatusPill></article>)}{!reviews?.due?.length && <div className="compliance-empty-inline">{error ? 'Review periods could not be loaded.' : 'You’re up to date. There are no completed periods waiting for review.'}</div>}</div>
        {!!reviews?.due?.length && <form className="compliance-review-form" onSubmit={recordReview}><Field as="textarea" label="Review note" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} rows={3} minLength={3} maxLength={2000} required placeholder="Describe what you checked and any concerns" style={{ padding: 12 }} /><Button disabled={busy === 'review'}>{busy === 'review' ? 'Recording…' : 'Record oldest period as reviewed'}</Button></form>}
        <div className="compliance-history"><h3>Recently reviewed</h3>{(reviews?.recent || []).slice(0, 6).map((review) => <article key={review.id}><div><b>{date(review.periodStart)} – {date(review.periodEnd)}</b><small>Reviewed by {review.reviewedBy} · {dateTime(review.reviewedAt)} · {review.entriesInPeriod} entries</small></div><p>{review.note}</p></article>)}{!reviews?.recent?.length && <p className="compliance-empty-inline">{error ? 'Review history could not be loaded.' : 'Completed reviews will appear here.'}</p>}</div>
      </section>}

      {activeTab === 'Findings' && <section className="compliance-section"><div className="compliance-section-heading"><div><h2>Findings register</h2><p>Document issues, link the audit evidence, and follow each one through resolution.</p></div><div className="compliance-finding-filters"><ChoiceChip active={findingStatus === 'Open'} onClick={() => setFindingStatus('Open')}>Open</ChoiceChip><ChoiceChip active={findingStatus === 'Resolved'} onClick={() => setFindingStatus('Resolved')}>Resolved history</ChoiceChip></div></div><div className="compliance-findings-list">{findings.map((finding) => <button type="button" className="compliance-finding-row" key={finding.id} onClick={() => openFinding(finding)}><span className={`compliance-severity is-${finding.severity?.toLowerCase()}`}>{finding.severity}</span><span><b>{finding.title}</b><small>{finding.status} · About {finding.subject || 'multiple or unassigned actors'} · Raised by {finding.raisedBy} · {dateTime(finding.raisedAt)}</small></span><span className="compliance-finding-extra">{finding.activeHolds || 0} holds&nbsp; →</span></button>)}{!findings.length && <div className="compliance-empty-inline">{error ? 'Findings could not be loaded.' : `No ${findingStatus.toLowerCase()} findings.`}</div>}</div></section>}

      {activeTab === 'Red flags' && <RedFlagsSection currentUser={currentUser} onOpenFinding={(id) => { setActiveTab('Findings'); openFinding({ id }) }} />}

      {activeTab === 'Payment holds' && <section className="compliance-section"><div className="compliance-section-heading"><div><h2>Payment holds</h2><p>Holds pause payment, reconciliation, refund confirmation and requester cancellation while Compliance investigates.</p></div><ChoiceChip active={showAllHolds} onClick={() => setShowAllHolds((value) => !value)}>{showAllHolds ? 'Showing all holds' : 'Show lifted too'}</ChoiceChip></div>
        <form className="compliance-hold-form" onSubmit={(event) => placeHold(event)}><div className="compliance-hold-form-heading"><b>Place a hold</b><small>Use the request ID from its detail or audit record.</small></div><Field label="Request ID" value={holdRequestId} onChange={(event) => setHoldRequestId(event.target.value)} required placeholder="Request UUID" /><Field label="Reason" value={holdReason} onChange={(event) => setHoldReason(event.target.value)} minLength={3} maxLength={1000} required placeholder="Why should Finance pause this request?" /><Button disabled={busy === 'hold'}>{busy === 'hold' ? 'Placing hold…' : 'Place payment hold'}</Button></form>
        <div className="compliance-hold-list">{holds.map((hold) => <article key={hold.id}><div className="compliance-hold-mark">Ⅱ</div><div className="compliance-hold-copy"><b>{hold.requestTitle}</b><span>{hold.referenceNo} · Placed by {hold.placedBy} · {dateTime(hold.placedAt)}</span><small>{hold.reason}</small>{hold.liftedAt && <small>Lifted by {hold.liftedBy} · {hold.liftReason}</small>}</div>{!hold.liftedAt && <div className="compliance-lift-controls"><input aria-label={`Reason for lifting hold on ${hold.requestTitle}`} value={liftReasons[hold.id] || ''} onChange={(event) => setLiftReasons((current) => ({ ...current, [hold.id]: event.target.value }))} placeholder="Reason to lift" /><Button variant="secondary" disabled={busy === `lift-${hold.id}`} onClick={() => liftHold(hold)}>{busy === `lift-${hold.id}` ? 'Lifting…' : 'Lift hold'}</Button></div>}</article>)}{!holds.length && <div className="compliance-empty-inline">{error ? 'Payment holds could not be loaded.' : `No ${showAllHolds ? '' : 'active '}payment holds.`}</div>}</div>
      </section>}
    </Surface>

    {createOpen && <Modal title="Raise a compliance finding" onClose={() => setCreateOpen(false)} footer={null}><form className="compliance-form" onSubmit={createFinding}><Notice>{selectedAuditIds.length ? `${selectedAuditIds.length} audit entr${selectedAuditIds.length === 1 ? 'y is' : 'ies are'} linked to this finding.` : 'You can link audit entries later by selecting them before opening this form.'} High severity findings are flagged to the Super Admin automatically. If the selected entries involve several people, choose whose actions the finding concerns; related request holds are created when the finding is flagged.</Notice>{selectedActors.length > 1 && <Field as="select" label="Whose actions is this finding about?" value={form.subjectUserId} onChange={(event) => setForm((current) => ({ ...current, subjectUserId: event.target.value }))} options={[{ value: '', label: 'Choose a person' }, ...selectedActors.map((actor) => ({ value: actor.id, label: actor.name }))]} required />}{selectedActors.length === 1 && <Notice>About {selectedActors[0].name}. The finding will be linked to their activity and related requests.</Notice>}{creatingOwnFinding && <Notice tone="warning">A Compliance officer cannot raise a finding about their own activity. Another Compliance officer must record it.</Notice>}<Field label="Finding title" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} minLength={3} maxLength={200} required placeholder="A clear, concise finding" /><Field as="textarea" label="What did you find?" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} rows={4} minLength={3} maxLength={4000} required placeholder="Describe the evidence and why it needs attention" style={{ padding: 12 }} /><div className="compliance-form-two"><Field as="select" label="Severity" value={form.severity} onChange={(event) => setForm((current) => ({ ...current, severity: event.target.value }))} options={['Low', 'Medium', 'High']} /><Field as="select" label="Related review (optional)" value={form.reviewId} onChange={(event) => setForm((current) => ({ ...current, reviewId: event.target.value }))} options={[{ value: '', label: 'No linked review' }, ...(reviews?.recent || []).map((review) => ({ value: review.id, label: `${date(review.periodStart)} review` }))]} /></div><Field label="Requests to hold (optional)" hint="Related requests are linked automatically from selected audit entries. Add other request UUIDs only if needed." value={form.holdRequestIds} onChange={(event) => setForm((current) => ({ ...current, holdRequestIds: event.target.value }))} placeholder="Request UUIDs" /><div className="compliance-form-actions"><Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button><Button disabled={busy === 'create-finding' || creatingOwnFinding || (selectedActors.length > 1 && !form.subjectUserId)}>{busy === 'create-finding' ? 'Saving…' : 'Save finding'}</Button></div></form></Modal>}

    {selectedFinding && <Modal title={selectedFinding.title} onClose={() => setSelectedFinding(null)} footer={null}><div className="compliance-detail-stack"><div className="compliance-detail-meta"><span className={`compliance-severity is-${selectedFinding.severity?.toLowerCase()}`}>{selectedFinding.severity}</span><StatusPill>{selectedFinding.status}</StatusPill>{selectedFinding.flaggedAt && <StatusPill>Flagged to Super Admin</StatusPill>}</div>{selectedFinding.subject && <Notice>{selectedFinding.subjectUserId === currentUser?.id ? 'This finding concerns your activity.' : `This finding concerns ${selectedFinding.subject}.`}</Notice>}{isOwnFinding && <Notice tone="warning">Because this finding concerns your activity, another Compliance officer must handle it.</Notice>}<p className="compliance-prose">{selectedFinding.description}</p><div className="compliance-evidence"><b className="compliance-subhead">Linked audit entries</b><span>{(selectedFinding.auditLogIds || []).map((id) => `#${id}`).join(' · ') || 'No audit entries linked'}</span></div>{selectedFinding.requestIds?.length > 0 && <div className="compliance-evidence"><b className="compliance-subhead">Related requests</b><span>{selectedFinding.requestIds.length} request{selectedFinding.requestIds.length === 1 ? '' : 's'} linked from the audit evidence.</span></div>}<div className="compliance-note-list">{(selectedFinding.notes || []).map((note) => <article key={note.id}><b>{note.fromSuperAdmin ? 'Super Admin reply' : note.author} · {dateTime(note.createdAt)}</b><p>{note.text}</p></article>)}</div>{!isOwnFinding && <form className="compliance-form" onSubmit={addFindingNote}><Field as="textarea" label="Add an internal note" value={noteText} onChange={(event) => setNoteText(event.target.value)} rows={2} minLength={3} maxLength={2000} required placeholder="Record a follow-up action" style={{ padding: 12 }} /><Button variant="secondary" disabled={busy === 'finding-note'}>{busy === 'finding-note' ? 'Adding…' : 'Add note'}</Button></form>}
      {!isOwnFinding && <form className="compliance-hold-form is-compact" onSubmit={(event) => placeHold(event, selectedFinding.id)}><div className="compliance-hold-form-heading"><b>Put a request on hold</b><small>Finance will be told immediately.</small></div><Field label="Request UUID" value={holdRequestId} onChange={(event) => setHoldRequestId(event.target.value)} required placeholder="Request ID" /><Field label="Reason" value={holdReason} onChange={(event) => setHoldReason(event.target.value)} minLength={3} maxLength={1000} required placeholder="Reason for the hold" /><Button variant="secondary" disabled={busy === 'hold'}>{busy === 'hold' ? 'Placing…' : 'Place hold'}</Button></form>}
      {!!selectedFinding.holds?.length && <div className="compliance-detail-holds"><b className="compliance-subhead">Holds linked to this finding</b>{selectedFinding.holds.map((hold) => <div key={hold.id}><span>{hold.referenceNo} · {hold.requestTitle} · {hold.liftedAt ? 'Lifted' : 'Active'}</span>{!hold.liftedAt && !isOwnFinding && <div className="compliance-lift-controls"><input aria-label={`Reason for lifting hold on ${hold.requestTitle}`} value={liftReasons[hold.id] || ''} onChange={(event) => setLiftReasons((current) => ({ ...current, [hold.id]: event.target.value }))} placeholder="Reason to lift" /><Button variant="secondary" onClick={() => liftHold(hold)}>Lift hold</Button></div>}</div>)}</div>}
      {selectedFinding.status === 'Open' && !isOwnFinding && <div className="compliance-finding-actions">{!selectedFinding.flaggedAt && <Button variant="secondary" disabled={busy === 'finding-flag'} onClick={flagSelectedFinding}>{busy === 'finding-flag' ? 'Flagging…' : 'Flag to Super Admin'}</Button>}<form className="compliance-form" onSubmit={resolveSelectedFinding}><Field as="textarea" label="Resolution" value={resolution} onChange={(event) => setResolution(event.target.value)} rows={2} minLength={3} maxLength={2000} required placeholder="What was done to close this finding?" style={{ padding: 12 }} /><Notice>Resolving this finding also lifts its linked payment holds. To keep a request paused, place a new hold after resolving.</Notice><Button variant="mint" disabled={busy === 'finding-resolve'}>{busy === 'finding-resolve' ? 'Resolving…' : 'Resolve finding'}</Button></form></div>}</div></Modal>}
  </main>
}
