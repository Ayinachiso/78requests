import { Button, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { requestReference, requestTitle, dateTime } from '../../services/requestPresentation.js'
import { financeStatusLabel } from './financeDashboardUtils.js'
import { useDialogAccessibility } from '../../components/useDialogAccessibility.js'

function AfterPaymentPage({ onNavigate, payment }) {
  const dialogRef = useDialogAccessibility({ onEscape: () => onNavigate('finance', 'payments') })
  const record = payment?.recordedPayment
  if (!record) return <Surface><h2>Payment record unavailable</h2><p>There is no successful payment response to display.</p><Button onClick={() => onNavigate('finance', 'payments')}>Back to payments</Button></Surface>
  const currency = record.currency || payment.currency || 'NGN'
  const amount = new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(record.amount)
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onNavigate('finance', 'home') }}>
    <section ref={dialogRef} tabIndex={-1} className="finance-success-dialog" role="dialog" aria-modal="true" aria-labelledby="finance-payment-success-title"><button type="button" aria-label="Close payment confirmation" title="Close" onClick={() => onNavigate('finance', 'payments')} style={{ position:'absolute', top:16, right:16, width:36, height:36, display:'grid', placeItems:'center', border:'1px solid var(--line)', borderRadius:'50%', background:'var(--surface)', color:'var(--ink)', fontSize:21, cursor:'pointer' }}>×</button><span className="finance-success-mark">✓</span><div className="finance-status-line"><h2 id="finance-payment-success-title">Payment recorded</h2><StatusPill>{record.status}</StatusPill></div><p>{payment.referenceNo || requestReference(payment)} · {requestTitle(payment)}</p><Surface className="finance-confirm-summary">{[['Amount recorded', amount], ['Reference', record.reference || 'Not provided'], ['Reason for part payment', record.note], ['Completed', dateTime(record.completedAt || record.initiatedAt)], ['Request status', payment.status ? financeStatusLabel(payment) : '']].filter(([, value]) => value).map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</Surface><p className="finance-footnote">The backend recorded this payment. A bank transfer is not initiated by this screen.</p><div className="finance-success-actions"><Button onClick={() => onNavigate('finance', 'payments')}>Back to payments</Button><Button variant="secondary" onClick={() => onNavigate('finance', 'breakdown')}>View breakdown</Button></div></section>
  </div>
}
export default AfterPaymentPage
