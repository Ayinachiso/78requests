import { Button, StatusPill } from '../../components/ProcurementUI.jsx'

function ReceiptCheckPage({ onNavigate, payment }) {
  const request=payment||{id:'PR-ENG-0054',item:'Wireless keyboard and mouse',requester:'Adaeze Okafor',amount:'₦32,000'}
  const reference=request.id==='PR-ENG-0054'?'B78-20881':`B78-${request.id.replaceAll('-','')}`
  const account=request.requester==='Dayo Lawal'?'6619':request.requester==='Tobi Alade'?'5518':'2291'
  const category=request.category|| (request.item.toLowerCase().includes('travel')?'Events & travel':request.item.toLowerCase().includes('lunch')?'Events & travel':'IT equipment')
  const initials=request.requester.split(' ').map((part)=>part[0]).join('').slice(0,2)
  const close=()=>onNavigate('finance','home')
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)close()}}>
    <aside className="employee-request-drawer finance-side-drawer" role="dialog" aria-modal="true" aria-label="Payment receipt details">
      <div className="finance-drawer-topline"><span>{request.id} · {reference}</span><button className="employee-drawer-close" type="button" aria-label="Close" onClick={close}>×</button></div>
      <h2 className="finance-drawer-title">{request.item}</h2><div className="finance-status-line"><StatusPill>Waiting for receipt</StatusPill><b>{request.amount}</b></div>
      <div className="finance-detail-callout"><b>Paid today, 8:52 AM</b><span>Reference {reference}. Waiting for {request.requester.split(' ')[0]} to add the receipt.</span></div>
      <div className="finance-requester"><span className="finance-avatar">{initials}</span><div><b>{request.requester}</b><small>{request.requester==='Adaeze Okafor'?'Product Designer · Engineering':request.requester==='Dayo Lawal'?'Engineer · Engineering':'Operations · Operations'}</small></div></div>
      <div className="finance-details-grid"><div><span>Category</span><b>{category}</b></div><div><span>Pays to</span><b>Account ending {account}</b></div><div className="finance-detail-wide"><span>Why they asked</span><b>{request.item==='Wireless keyboard and mouse'?'The old keyboard has keys that no longer register.':'The payment is waiting for its supporting receipt.'}</b></div></div>
      <h3 className="finance-detail-heading">Payment record</h3><div className="finance-details-grid">{[['Reference',reference],['Status','Successful'],['Amount',request.amount],['Date','Today, 8:52 AM'],['Paid by','You'],['Into account',`•••• ${account}`]].map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
      <h3 className="finance-detail-heading">Approval trail</h3><ol className="finance-trail"><li><b>Adaeze Okafor</b><small>Sent the request · Mon, 9 Nov</small></li><li><b>Chidi Eze</b><small>Team Lead · Approved</small></li><li><b>Zainab Musa</b><small>Staff Engineer · Approved</small></li><li><b>Kunle Adeyemi</b><small>Head of Engineering · Approved</small></li><li className="is-current"><b>You</b><small>Pays from Bank78 · Paid today</small></li><li><b>You</b><small>Check the receipt · Waiting for Adaeze</small></li></ol>
      <p className="finance-footnote">Every payment and check is saved in the audit log.</p><div className="finance-sticky-actions"><Button variant="secondary" onClick={()=>onNavigate('finance','updates')}>Remind Adaeze</Button></div>
    </aside>
  </div>
}
export default ReceiptCheckPage
