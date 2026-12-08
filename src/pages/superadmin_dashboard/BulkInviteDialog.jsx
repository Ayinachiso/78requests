import { useState } from 'react'
import { managementApi } from '../../services/managementApi.js'
import { dashboardStyles as styles } from '../../styles/dashboardStyles.js'

function BulkInviteDialog({ onClose, onComplete }) {
  const [file, setFile] = useState(null)
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function downloadTemplate() {
    setBusy(true); setError('')
    try {
      const csv = await managementApi.getBulkInviteTemplate()
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a')
      anchor.href = url; anchor.download = 'bulk-invite-template.csv'; anchor.click()
      URL.revokeObjectURL(url)
    } catch (requestError) { setError(requestError.message || 'Could not download the CSV template.') }
    finally { setBusy(false) }
  }

  async function run(dryRun) {
    if (!file) { setError('Choose a CSV file first.'); return }
    setBusy(true); setError('')
    try {
      const result = await managementApi.bulkInvite(file, dryRun)
      setRows(result.results || [])
      if (!dryRun) { setDone(true); onComplete?.(result) }
    } catch (requestError) {
      const detail = requestError.details
      if (detail?.results) setRows(detail.results)
      setError(requestError.message || 'The CSV could not be processed.')
    } finally { setBusy(false) }
  }

  const errors = rows.filter((row) => ['Error', 'NotInvited'].includes(row.outcome))
  return <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }} style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(15,20,17,.48)' }}>
    <section role="dialog" aria-modal="true" aria-labelledby="bulk-invite-title" style={{ width: 'min(100%, 760px)', maxHeight: 'min(90vh, 760px)', overflowY: 'auto', padding: 24, border: '1px solid var(--line)', borderRadius: 22, background: 'var(--surface)', color: 'var(--ink)', boxShadow: '0 24px 80px rgba(0,0,0,.24)' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}><div><h2 id="bulk-invite-title" style={{ margin: 0, fontFamily: 'Sora, Inter, sans-serif' }}>Invite people from a CSV</h2><p style={{ maxWidth: 560, color: 'var(--muted)', fontSize: 13, lineHeight: 1.55 }}>Use the template columns Full name, Email and Department. Position, Reports to and Role are optional. Up to 500 people per file.</p></div><button type="button" aria-label="Close bulk invite" disabled={busy} onClick={onClose} style={{ ...styles.secondaryButton, width: 36, minHeight: 36, padding: 0 }}>×</button></header>
      <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', margin: '14px 0' }}><button type="button" disabled={busy} onClick={downloadTemplate} style={styles.secondaryButton}>Download CSV template</button><label style={{ display: 'grid', gap: 6, flex: '1 1 260px', fontSize: 12, fontWeight: 650 }}>CSV file<input type="file" accept=".csv,text/csv" onChange={(event) => { setFile(event.target.files?.[0] || null); setRows([]); setDone(false) }} /></label></div>
      {error && <p role="alert" style={{ color: 'var(--error-text)', fontSize: 12 }}>{error}</p>}
      {rows.length > 0 && <div style={{ marginTop: 14 }}><p role="status" style={{ fontSize: 13 }}>{errors.length ? `${errors.length} row${errors.length === 1 ? '' : 's'} need attention. No invitations were created.` : done ? `Invited ${rows.filter((row) => row.outcome === 'Invited').length} people.` : 'CSV check passed. No invitations were created yet.'}</p><div className="dashboard-table-scroll"><table style={styles.table}><thead><tr><th style={styles.th}>Line</th><th style={styles.th}>Email</th><th style={styles.th}>Result</th><th style={styles.th}>Details</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.line}-${row.email}`}><td style={styles.td}>{row.line}</td><td style={styles.td}>{row.email || '—'}</td><td style={styles.td}>{row.outcome}{row.emailSent === false ? ' · email failed' : ''}</td><td style={styles.td}>{row.message || (row.emailSent === false ? 'Invitation created; resend it from the user list.' : '')}</td></tr>)}</tbody></table></div></div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, flexWrap: 'wrap', marginTop: 18 }}><button type="button" disabled={busy || !file || done} onClick={() => run(true)} style={styles.secondaryButton}>{busy ? 'Checking…' : 'Check file'}</button>{rows.length > 0 && !errors.length && !done && <button type="button" disabled={busy} onClick={() => run(false)} style={styles.button}>{busy ? 'Inviting…' : 'Invite everyone'}</button>}</div>
    </section>
  </div>
}

export default BulkInviteDialog
