import { useRef, useState } from 'react'
import Panel from '../../components/Panel.jsx'
import { Button, Modal } from '../../components/ProcurementUI.jsx'
import { useActionDialog } from '../../components/useActionDialog.jsx'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'
import InlineErrorPopup from '../../components/InlineErrorPopup.jsx'

function localDateInputValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function DelegationTab({ users, delegations, delegationForm, setDelegationForm, createDelegation, endDelegation, busyId, loading, delegationError, setDelegationError }) {
  const { confirm, dialog } = useActionDialog()
  const [now] = useState(() => Date.now())
  const [showBacklogNotice, setShowBacklogNotice] = useState(false)
  const formRef = useRef(null)
  const continueAfterNotice = useRef(false)

  function openDelegationForm() {
    setDelegationError('')
    setDelegationForm({ fromUserId: '', toUserId: '', startsOn: localDateInputValue(), endsOn: '' })
  }

  function closeDelegationForm() {
    if (busyId === 'delegation:new') return
    setDelegationForm(null)
    setDelegationError('')
  }
  const delegationDialogRef = useDialogAccessibility({
    open: Boolean(delegationForm),
    onEscape: closeDelegationForm,
  })

  async function confirmEndDelegation(item) {
    const confirmed = await confirm({
      title: 'End this delegation?',
      message: `${item.toUser || item.toUserName || 'The delegate'} will stop covering ${item.fromUser || item.fromUserName || 'the approver'}. The delegation record will remain in history.`,
      submitLabel: 'End delegation',
      intent: 'danger',
    })
    if (confirmed) await endDelegation(item)
  }

  function interceptDelegationSubmit(event) {
    if (!continueAfterNotice.current) {
      event.preventDefault()
      setShowBacklogNotice(true)
      return
    }
    continueAfterNotice.current = false
    createDelegation(event)
  }

  function confirmDelegationNotice() {
    setShowBacklogNotice(false)
    continueAfterNotice.current = true
    formRef.current?.requestSubmit()
  }

  return <div className="rw-delegation-page">
    {dialog}
    {showBacklogNotice && <Modal title="A note about existing requests" onClose={() => setShowBacklogNotice(false)} footer={<><Button variant="secondary" onClick={() => setShowBacklogNotice(false)}>Cancel</Button><Button onClick={confirmDelegationNotice}>Continue</Button></>}>
      <p>Requests already waiting for approval will stay with their current approver. This delegation applies to new requests that arrive during the dates you selected.</p>
    </Modal>}
    <Panel className="rw-panel rw-delegation-history">
      <div className="rw-section-heading"><div><h2>Delegation records</h2><p>Current and past cover arrangements.</p></div></div>
      {loading ? <p className="rw-empty" role="status">Loading delegation records…</p> : delegations.length ? <div className="rw-delegation-records">{delegations.map((item) => {
        const startsAt = new Date(item.startsAt).getTime()
        const endsAt = new Date(item.endsAt).getTime()
        const ended = Boolean(item.revokedAt) || item.status === 'Ended' || endsAt <= now
        const scheduled = !ended && startsAt > now
        const status = ended ? 'Ended' : scheduled ? 'Scheduled' : 'Active'
        return <article className="rw-delegation-record" key={item.id}>
          <div><b>{item.fromUser || item.fromUserName || item.fromUserId} <span aria-hidden="true">→</span> {item.toUser || item.toUserName || item.toUserId}</b><small>{new Date(item.startsAt).toLocaleString()} – {new Date(item.endsAt).toLocaleString()}</small>{item.reason && <small>{item.reason}</small>}</div>
          <span className={ended ? 'rw-record-status is-ended' : 'rw-record-status'}>{status}</span>
          {!ended && <button type="button" className="rw-secondary" disabled={busyId === `delegation:${item.id}`} onClick={() => confirmEndDelegation(item)}>{busyId === `delegation:${item.id}` ? 'Ending…' : 'End delegation'}</button>}
        </article>
      })}</div> : <p className="rw-empty">No delegation records yet.</p>}
    </Panel>

    <Panel className="rw-panel rw-add-delegation">
      <div className="rw-section-heading"><div><h2>Add a delegation</h2><p>Arrange temporary cover for an approver.</p></div></div>
      <button type="button" className="rw-primary rw-new-delegation" onClick={openDelegationForm}>＋ Add new delegation</button>
    </Panel>

    {delegationForm && <div className="rw-department-drawer-backdrop rw-delegation-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDelegationForm() }}>
      <aside ref={delegationDialogRef} tabIndex={-1} className="rw-department-drawer rw-delegation-drawer" role="dialog" aria-modal="true" aria-labelledby="rw-delegation-drawer-title" aria-describedby="rw-delegation-drawer-description">
        <header className="rw-department-drawer-heading">
          <h2 id="rw-delegation-drawer-title">New delegation</h2>
          <button type="button" className="rw-department-drawer-close" aria-label="Close new delegation" onClick={closeDelegationForm}>×</button>
        </header>
        <p id="rw-delegation-drawer-description" className="rw-delegation-drawer-description">While the approver is away, the delegate gets their requests instead.</p>
        <form ref={formRef} className="rw-delegation-form rw-delegation-drawer-form" onSubmit={interceptDelegationSubmit}>
          <label className="rw-field-label">Approver who is away<select autoFocus name="fromUserId" required value={delegationForm.fromUserId || ''} onChange={(event) => {
            const fromUserId = event.target.value
            setDelegationForm((current) => ({ ...current, fromUserId, toUserId: current.toUserId === fromUserId ? '' : current.toUserId }))
            setDelegationError('')
          }}><option value="">Choose a person</option>{users.filter((user) => user.role).map((user) => <option key={user.id} value={user.id}>{user.fullName} · {user.role}</option>)}</select></label>
          <label className="rw-field-label">Delegate<select name="toUserId" required value={delegationForm.toUserId || ''} onChange={(event) => {
            setDelegationForm((current) => ({ ...current, toUserId: event.target.value }))
            setDelegationError('')
          }}><option value="">Choose a person</option>{users.filter((user) => user.id !== delegationForm.fromUserId).map((user) => <option key={user.id} value={user.id}>{user.fullName} · {user.role || user.department}</option>)}</select></label>
          <div className="rw-delegation-date-grid">
            <label className="rw-field-label">From<input name="startsOn" type="date" required value={delegationForm.startsOn || ''} onChange={(event) => {
              const startsOn = event.target.value
              setDelegationForm((current) => ({ ...current, startsOn, endsOn: current.endsOn && current.endsOn < startsOn ? '' : current.endsOn }))
              setDelegationError('')
            }} /></label>
            <label className="rw-field-label">To<input name="endsOn" type="date" required min={delegationForm.startsOn || undefined} value={delegationForm.endsOn || ''} onChange={(event) => {
              setDelegationForm((current) => ({ ...current, endsOn: event.target.value }))
              setDelegationError('')
            }} /></label>
          </div>
          <label className="rw-field-label rw-delegation-reason">Reason<input name="reason" required minLength={3} maxLength={500} placeholder="e.g. Annual leave" onChange={() => setDelegationError('')} /></label>
          <InlineErrorPopup message={delegationError} onClose={() => setDelegationError('')} />
          <div className="rw-delegation-form-actions"><button type="submit" className="rw-primary rw-save-delegation" disabled={busyId === 'delegation:new'}>{busyId === 'delegation:new' ? 'Saving…' : 'Save delegation'}</button></div>
        </form>
      </aside>
    </div>}
  </div>
}

export default DelegationTab
