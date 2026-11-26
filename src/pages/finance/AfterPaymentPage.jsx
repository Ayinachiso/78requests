import { Button, StatusPill, Surface } from '../../components/ProcurementUI.jsx'

function AfterPaymentPage({ onNavigate, payment }) {
  const request=payment||{id:'PR-ENG-0055',item:'Printer toner, 2 cartridges',requester:'Adaeze Okafor',amount:'₦45,000'}
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)onNavigate('finance','home')}}>
    <section className="finance-success-dialog" role="dialog" aria-modal="true" aria-labelledby="finance-payment-success-title"><span className="finance-success-mark">✓</span><div className="finance-status-line"><h2 id="finance-payment-success-title">Payment sent</h2><StatusPill>Paid</StatusPill></div><p>{request.id} · {request.item}</p><Surface className="finance-confirm-summary">{[['Amount paid',request.amount],['Recipient',request.requester],['Bank reference',`B78-${request.id.replaceAll('-','')}`],['Paid from','Bank78 operating account']].map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)}</Surface><div className="finance-success-actions"><Button onClick={()=>onNavigate('finance','payments')}>Back to payments</Button><Button variant="secondary" onClick={()=>onNavigate('finance','breakdown')}>View breakdown</Button></div></section>
  </div>
}
export default AfterPaymentPage
