import { useRef, useState } from 'react'
import { managementApi } from '../../services/managementApi.js'
import { passkeyApi } from '../../services/passkeyApi.js'
import Icon from '../../components/Icon.jsx'
import InlineErrorPopup from '../../components/InlineErrorPopup.jsx'
import { userFacingErrorMessage } from '../../services/apiClient.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'
import '../../styles/invitation-dialogs.css'

function BulkInviteDialog({ onClose, onComplete, scope = 'superadmin' }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [checked, setChecked] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dialogRef = useDialogAccessibility({ onEscape: () => { if (!busy) onClose() } })

  function downloadTemplate() {
    setError('')
    const csv = '\uFEFFFull name,Email,Department,Role\r\n'
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = 'bulk-invite-template.csv'; anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function selectFile(nextFile) {
    if (!nextFile) return
    setError(''); setRows([]); setDone(false); setChecked(false)
    if (!nextFile.name.toLowerCase().endsWith('.csv')) { setFile(null); setError('Choose a .csv file. Save spreadsheet files as CSV UTF-8.'); return }
    if (nextFile.size > 1024 * 1024) { setFile(null); setError('The CSV must be 1 MB or smaller. Split larger files before uploading.'); return }
    setFile(nextFile)
  }

  async function run(dryRun) {
    if (!file) { setError('Choose a CSV file first.'); return }
    setBusy(true); setError('')
    try {
      const result = dryRun
        ? await managementApi.bulkInvite(file, true)
        : await passkeyApi.runProtectedAction('ChangeAdminAccount', '00000000-0000-0000-0000-000000000000', (confirmation) => managementApi.bulkInvite(file, false, confirmation))
      const results = (result.results || []).map((row) => ({
        ...row,
        message: row.message ? userFacingErrorMessage(new Error(row.message)) : row.message,
      }))
      setRows(results)
      setChecked(dryRun)
      if (!dryRun) {
        setDone(true)
        const invited = result.invited ?? results.filter((row) => row.outcome === 'Invited').length
        onComplete?.({ ...result, invited })
      }
    } catch (requestError) {
      const detail = requestError.details
      if (detail?.results) setRows(detail.results.map((row) => ({
        ...row,
        message: row.message ? userFacingErrorMessage({ message: row.message, status: requestError.status }) : row.message,
      })))
      setChecked(false)
      setError(userFacingErrorMessage(requestError, 'The CSV could not be processed.'))
    } finally { setBusy(false) }
  }

  const errors = rows.filter((row) => ['Error', 'NotInvited'].includes(row.outcome))
  const accepted = rows.filter((row) => ['Ready', 'Invited'].includes(row.outcome)).length

  return <div className="invite-dialog-backdrop bulk-invite-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <section ref={dialogRef} tabIndex={-1} className="bulk-invite-dialog" role="dialog" aria-modal="true" aria-labelledby="bulk-invite-title">
      <header className="bulk-invite-header">
        <div><h2 id="bulk-invite-title">Invite many people at once</h2><p>Upload a CSV with full name, company email, department and role. Use names from the organisation. We check every row before anything is sent.{scope !== 'superadmin' ? ' HR can invite ordinary staff roles; the API checks every row and blocks restricted access roles.' : ''}</p></div>
        <button type="button" className="invite-close bulk-close" aria-label="Close bulk upload" disabled={busy} onClick={onClose}><Icon name="close" size={21} /></button>
      </header>

      {!file && <div className={`bulk-dropzone${dragging ? ' is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files?.[0]) }}>
        <Icon name="upload" size={48} strokeWidth={1.7} />
        <h3>Drop your CSV here</h3>
        <div className="bulk-dropzone-actions"><button type="button" className="invite-primary" onClick={() => inputRef.current?.click()} disabled={busy}>Choose a file</button></div>
        <input ref={inputRef} type="file" accept=".csv,text/csv" onChange={(event) => { selectFile(event.target.files?.[0]); event.target.value = '' }} aria-label="Choose a CSV file" />
      </div>}

      {file && <div className="bulk-selected-file"><span className="bulk-file-icon"><Icon name="list" size={22} /></span><span><b>{file.name}</b><small>{(file.size / 1024).toFixed(1)} KB · Ready to check</small></span><button type="button" aria-label="Remove selected file" onClick={() => { setFile(null); setRows([]); setChecked(false); setDone(false) }}>×</button></div>}

      <InlineErrorPopup message={error} onClose={() => setError('')} />

      {rows.length > 0 && <div className="bulk-results">
        <div className="bulk-results-summary"><b>{errors.length ? `${errors.length} row${errors.length === 1 ? '' : 's'} need attention` : done ? `Invited ${rows.filter((row) => row.outcome === 'Invited').length} people` : checked ? `${accepted} ${accepted === 1 ? 'person is' : 'people are'} ready` : 'Check the results'}</b><span>{errors.length ? 'No invitations were created. Fix the CSV and check it again.' : done ? 'Invitation processing finished.' : checked ? 'No invitations have been sent yet.' : ''}</span></div>
        <div className="dashboard-table-scroll"><table><colgroup><col style={{ width: 70 }} /><col style={{ width: 180 }} /><col style={{ width: 160 }} /><col /></colgroup><thead><tr><th>Line</th><th>Email</th><th>Result</th><th>Details</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.line}-${row.email}`}><td>{row.line}</td><td>{row.email || '—'}</td><td>{row.outcome}{row.emailSent === false ? ' · email failed' : ''}</td><td>{row.message || (row.emailSent === false ? 'Invitation created; resend it from the user list.' : '')}</td></tr>)}</tbody></table></div>
      </div>}

      <footer className="bulk-invite-footer">
        <button type="button" className="bulk-template-link" disabled={busy} onClick={downloadTemplate}>Download blank CSV template</button>
        <div>{file && <button type="button" className="invite-secondary" disabled={busy || done} onClick={() => run(true)}>{busy ? 'Checking…' : 'Check file'}</button>}{file && checked && rows.length > 0 && !errors.length && !done && <button type="button" className="invite-primary" disabled={busy} onClick={() => run(false)}>{busy ? 'Inviting…' : 'Invite everyone'}</button>}</div>
      </footer>
    </section>
  </div>
}

export default BulkInviteDialog
