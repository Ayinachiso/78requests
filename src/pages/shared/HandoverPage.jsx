import { useEffect, useState } from 'react'
import { Button, Field, Notice, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import FeedbackToast from '../../components/FeedbackToast.jsx'
import { managementApi } from '../../services/managementApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import '../../styles/compliance.css'

export default function HandoverPage({ currentUser, role, onOpenAuth, onNavigate }) {
  const [handover, setHandover] = useState(null)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(isApiConfigured())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [twoFactorNeeded, setTwoFactorNeeded] = useState(false)
  const isRecipient = handover && handover.toUserId === currentUser?.id
  const isSender = handover && handover.fromUserId === currentUser?.id

  useEffect(() => {
    if (!isApiConfigured()) { setLoading(false); return undefined }
    let active = true
    managementApi.getHandover().then((result) => { if (active) setHandover(result || null) })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load the handover.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function decide(action) {
    if (!handover) return
    setBusy(true); setError(''); setNotice('')
    try {
      let updated
      if (action === 'accept') updated = await managementApi.acceptHandover(handover.id, { note: note.trim() || null })
      else if (action === 'decline') updated = await managementApi.declineHandover(handover.id, { note: note.trim() || null })
      else updated = await managementApi.cancelHandover(handover.id, { note: note.trim() || null })
      setHandover(updated?.status === 'Pending' ? updated : null)
      setNote('')
      setNotice(action === 'accept' ? 'Handover accepted. Sign in again to load your new Super Admin access.' : action === 'decline' ? 'Handover declined. The Super Admin has been notified.' : 'Handover request cancelled.')
    } catch (requestError) {
      if (requestError.code === 'TwoFactorRequired') setTwoFactorNeeded(true)
      setError(requestError.message || `Could not ${action} this handover.`)
    }
    finally { setBusy(false) }
  }

  return <main className="compliance-page">
    <PageTitle eyebrow="Account ownership" title="Super Admin handover" description="A handover moves the Super Admin role to the person selected. The person receiving it must accept from their own account." />
    <FeedbackToast message={error} type="error" onClose={() => setError('')} />
    <FeedbackToast message={notice} type="success" onClose={() => setNotice('')} actionLabel={notice.includes('Sign in again') ? 'Sign in again' : undefined} onAction={onOpenAuth} />
    <FeedbackToast message={loading ? 'Checking for a handover request…' : ''} type="loading" onClose={() => {}} />
    {loading ? null : handover ? <Surface className="handover-card">
      <div className="handover-mark" aria-hidden="true">↗</div>
      <div className="handover-intro"><span className="compliance-frequency">Pending · expires {new Date(handover.expiresAt).toLocaleDateString()}</span><h2>{isRecipient ? `${handover.fromName} selected you` : `Handover to ${handover.toName}`}</h2><p>{isRecipient ? 'Accepting makes you the Super Admin and replaces your current role. Two-factor authentication must be enabled first.' : 'The selected person must accept this request from their own account.'}</p></div>
      <div className="handover-reason"><small>Reason</small><p>{handover.reason}</p></div>
      <Field as="textarea" label={isRecipient ? 'Note (optional)' : 'Decision note (optional)'} value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={500} placeholder="Add context for the audit record" style={{ padding: 12 }} />
      {isRecipient && <div className="handover-actions"><Button disabled={busy} onClick={() => decide('accept')}>{busy ? 'Working…' : 'Accept handover'}</Button><Button variant="secondary" disabled={busy} onClick={() => decide('decline')}>Decline</Button>{(!currentUser?.twoFactorEnabled || twoFactorNeeded) && <Button variant="secondary" onClick={() => onNavigate?.(role, 'account-security')}>Set up 2FA</Button>}</div>}
      {isSender && <div className="handover-actions"><Button variant="secondary" disabled={busy} onClick={() => decide('cancel')}>{busy ? 'Cancelling…' : 'Cancel request'}</Button></div>}
      {!isRecipient && !isSender && <Notice>This handover is only available to the person who started it and the person selected.</Notice>}
    </Surface> : <Surface className="compliance-empty"><span className="compliance-empty-mark">✓</span><h2>No handover request waiting</h2><p>When you are selected to receive the Super Admin role, the request will appear here and in your notifications.</p></Surface>}
  </main>
}
