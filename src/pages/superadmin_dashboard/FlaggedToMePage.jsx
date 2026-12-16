import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, ChoiceChip, Field, PageTitle, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import Icon from '../../components/Icon.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import { complianceApi } from '../../services/complianceApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { dateTime } from '../../services/requestPresentation.js'
import '../../styles/superadmin-findings.css'

function listItems(result) {
  if (Array.isArray(result)) return result
  if (Array.isArray(result?.items)) return result.items
  if (Array.isArray(result?.findings)) return result.findings
  return []
}

function detailItem(result) {
  return result?.finding || result?.item || result
}

function findingId(finding) {
  return finding?.id || finding?.findingId || finding?.key
}

function findingDate(finding) {
  return finding?.flaggedAt || finding?.createdAt || finding?.raisedAt || finding?.updatedAt
}

function findingReplies(finding) {
  const replies = finding?.replies || finding?.myReplies || finding?.responses
  return Array.isArray(replies) ? replies : []
}

function findingSummary(finding) {
  return finding?.description || finding?.summary || finding?.message || 'Compliance has flagged this finding for your response.'
}

export default function FlaggedToMePage() {
  const [findings, setFindings] = useState([])
  const [activeTab, setActiveTab] = useState('aboutYou')
  const [selectedId, setSelectedId] = useState('')
  const [selectedFinding, setSelectedFinding] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [loading, setLoading] = useState(isApiConfigured())
  const [detailLoading, setDetailLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!isApiConfigured()) { setLoading(false); return }
    setLoading(true)
    setError('')
    try {
      const result = await complianceApi.flaggedFindings()
      const items = listItems(result)
      setFindings(items)
      setSelectedId((current) => current && items.some((item) => String(findingId(item)) === String(current)) ? current : '')
    } catch (requestError) {
      setError(requestError.message || 'Flagged items could not be loaded.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const visibleFindings = useMemo(() => findings.filter((finding) => activeTab === 'aboutYou' ? finding.aboutYou === true : finding.aboutYou !== true), [activeTab, findings])
  const aboutMeCount = findings.filter((finding) => finding.aboutYou === true).length
  const aboutOthersCount = findings.length - aboutMeCount
  const selectedSummary = selectedFinding || findings.find((item) => String(findingId(item)) === String(selectedId))

  const openFinding = async (finding) => {
    const id = findingId(finding)
    if (!id) return
    setSelectedId(id)
    setSelectedFinding(null)
    setReplyText('')
    setError('')
    setNotice('')
    setDetailLoading(true)
    try {
      setSelectedFinding(detailItem(await complianceApi.flaggedFinding(id)))
    } catch (requestError) {
      setError(requestError.message || 'This flagged item could not be opened.')
    } finally { setDetailLoading(false) }
  }

  const sendReply = async (event) => {
    event.preventDefault()
    const text = replyText.trim()
    if (!selectedId || text.length < 3 || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      await complianceApi.replyToFinding(selectedId, text)
      setSelectedFinding(detailItem(await complianceApi.flaggedFinding(selectedId)))
      setReplyText('')
      setNotice('Your reply was sent.')
      await load()
    } catch (requestError) {
      setError(requestError.message || 'Your reply could not be sent.')
    } finally { setBusy(false) }
  }

  return <div className="superadmin-findings-page">
    <PageTitle title="Flagged to me" description="Findings Compliance has escalated for your response." actions={<Button variant="secondary" onClick={load} disabled={loading} icon={<Icon name="reset" size={16} />}>{loading ? 'Refreshing…' : 'Refresh'}</Button>} />
    <FeedbackToast message={error || notice} type={error ? 'error' : 'success'} onClose={() => { setError(''); setNotice('') }} />

    <Surface className="superadmin-findings-shell">
      <div className="superadmin-findings-toolbar">
        <div className="superadmin-findings-tabs" role="group" aria-label="Filter escalations">
          <ChoiceChip active={activeTab === 'aboutYou'} onClick={() => { setActiveTab('aboutYou'); setSelectedId(''); setSelectedFinding(null) }}>About me <span>{aboutMeCount}</span></ChoiceChip>
          <ChoiceChip active={activeTab === 'aboutOthers'} onClick={() => { setActiveTab('aboutOthers'); setSelectedId(''); setSelectedFinding(null) }}>About others <span>{aboutOthersCount}</span></ChoiceChip>
        </div>
        <small>{findings.length} {findings.length === 1 ? 'escalation' : 'escalations'}</small>
      </div>

      <div className="superadmin-findings-columns">
        <section className="superadmin-findings-list" aria-label={`${activeTab === 'aboutYou' ? 'About me' : 'About others'} findings`}>
          {loading && <p className="superadmin-findings-empty" role="status">Loading escalations…</p>}
          {!loading && visibleFindings.map((finding) => {
            const id = findingId(finding)
            return <button type="button" className={`superadmin-finding-row${String(selectedId) === String(id) ? ' is-selected' : ''}`} key={id} aria-pressed={String(selectedId) === String(id)} onClick={() => openFinding(finding)}>
              <span className={`superadmin-finding-severity is-${String(finding.severity || 'medium').toLowerCase()}`}><i aria-hidden="true" />{finding.severity || 'Flagged'}</span>
              <b>{finding.title || finding.name || 'Compliance finding'}</b>
              <span className="superadmin-finding-subject">{finding.aboutYou === true ? 'About your actions' : `About ${finding.about || 'another person'}`}</span>
              <span className="superadmin-finding-summary">{findingSummary(finding)}</span>
              <small>{dateTime(findingDate(finding))}</small>
            </button>
          })}
          {!loading && !visibleFindings.length && <div className="superadmin-findings-empty"><span aria-hidden="true">✓</span><b>Nothing in this view</b><p>{error ? 'Try refreshing the list.' : activeTab === 'aboutYou' ? 'No findings about your actions have been escalated.' : 'No findings about other people have been escalated.'}</p></div>}
        </section>

        <section className="superadmin-finding-detail" aria-label="Selected escalation" aria-live="polite">
          {!selectedId && <div className="superadmin-findings-empty superadmin-findings-prompt"><span aria-hidden="true"><Icon name="roles" size={22} /></span><b>Select an escalation</b><p>Open a flagged item to review its summary and respond to Compliance.</p></div>}
          {detailLoading && <p className="superadmin-findings-empty" role="status">Loading finding details…</p>}
          {selectedSummary && !detailLoading && <>
            <div className="superadmin-finding-detail-top">
              <div><span className={`superadmin-finding-severity is-${String(selectedSummary.severity || 'medium').toLowerCase()}`}><i aria-hidden="true" />{selectedSummary.severity || 'Flagged'}</span><h2>{selectedSummary.title || selectedSummary.name || 'Compliance finding'}</h2></div>
              <StatusPill>{selectedSummary.status || 'Open'}</StatusPill>
            </div>
            <p className="superadmin-finding-about">{selectedSummary.aboutYou === true ? 'This finding concerns your actions.' : `This finding was escalated because it concerns ${selectedSummary.about || 'another person'}.`}</p>
            <div className="superadmin-finding-description"><span>Finding summary</span><p>{findingSummary(selectedSummary)}</p></div>
            <div className="superadmin-finding-replies">
              <h3>Replies</h3>
              {findingReplies(selectedSummary).map((reply, index) => <article key={reply.id || `${reply.createdAt || index}-${index}`}><b>{reply.author || reply.authorName || (reply.fromSuperAdmin ? 'You' : 'Compliance')}{reply.createdAt ? ` · ${dateTime(reply.createdAt)}` : ''}</b><p>{reply.text || reply.message || reply.body}</p></article>)}
              {!findingReplies(selectedSummary).length && <p className="superadmin-finding-reply-empty">No replies yet. Add context for Compliance below.</p>}
            </div>
            <form className="superadmin-finding-reply-form" onSubmit={sendReply}>
              <Field as="textarea" label="Reply to Compliance" value={replyText} onChange={(event) => setReplyText(event.target.value)} rows={3} minLength={3} maxLength={2000} required placeholder="Add context or respond to the finding" style={{ padding: 12 }} />
              <Button disabled={busy || replyText.trim().length < 3}>{busy ? 'Sending…' : 'Send reply'}<Icon name="send" size={15} /></Button>
            </form>
          </>}
        </section>
      </div>
    </Surface>
  </div>
}
