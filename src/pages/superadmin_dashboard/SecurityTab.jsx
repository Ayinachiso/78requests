import Panel from '../../components/Panel.jsx'

function SecurityTab({ loading, positions, positionEdits, setPositionEdits, savePosition, savingPosition }) {
  return <div className="rw-security-page">
    <Panel className="rw-panel rw-security-stages">
      <div className="rw-section-heading">
        <div>
          <h2>Approval position security</h2>
          <p>Choose which approval positions must confirm with a passkey before approving.</p>
        </div>
      </div>
      {loading ? <p className="rw-empty" role="status">Loading approval positions…</p> : positions.length ? <div className="rw-security-stage-list">{positions.map((position) => {
        const edit = positionEdits[position.positionId] || position
        const fixed = /\bcoo\b|chief operating officer/i.test(`${position.position || ''} ${position.suggestedRole || ''}`)
        const required = fixed || Boolean(edit.requiresPasskey)
        const changed = Boolean(positionEdits[position.positionId])
        return <article className="rw-security-stage" key={position.departmentId + '-' + position.positionId}>
          <div className="rw-security-stage-copy">
            <b>{position.position}</b>
            <small>{position.departmentName} · {position.suggestedRole || 'Approval role'}</small>
          </div>
          {fixed ? <span className="rw-locked-badge">🔒 Always required</span> : <>
            <div className="rw-bypass-control">
              <span>Require passkey</span>
              <button
                type="button"
                role="switch"
                aria-checked={required}
                aria-label={`Require passkey for ${position.position}`}
                className={`rw-switch${required ? ' is-on' : ''}`}
                onClick={() => setPositionEdits((current) => ({ ...current, [position.positionId]: { ...edit, requiresPasskey: !required } }))}
              ><span /></button>
            </div>
            {changed && <div className="rw-position-save">
              <button type="button" className="rw-secondary" disabled={savingPosition === position.positionId} onClick={() => setPositionEdits((current) => { const next = { ...current }; delete next[position.positionId]; return next })}>Cancel</button>
              <button type="button" className="rw-primary" disabled={savingPosition === position.positionId} onClick={() => savePosition(position)}>{savingPosition === position.positionId ? 'Saving…' : 'Save'}</button>
            </div>}
          </>}
        </article>
      })}</div> : <p className="rw-empty">No approval positions have been configured yet.</p>}
    </Panel>
  </div>
}

export default SecurityTab
