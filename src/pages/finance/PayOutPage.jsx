import { useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'
import Icon from '../../components/Icon.jsx'

const paymentMeta={
  'PR-ENG-0055':{account:'2291',category:'Stationery',reason:'The team printer ran out on Tuesday.'},
  'PR-ENG-0052':{account:'7740',category:'Software',reason:'The team needs this course to complete test automation work.'},
  'PR-OPS-0021':{account:'5518',category:'Stationery',reason:'Cleaning supplies for the office floor.'},
  'PR-FIN-0008':{account:'4410',category:'Events & travel',reason:'Training for the Finance team.'},
}
function PayOutPage({ onNavigate, payment }) {
  const [confirm,setConfirm]=useState(false)
  const [code,setCode]=useState('')
  const request=payment||{id:'PR-ENG-0055',item:'Printer toner, 2 cartridges',requester:'Adaeze Okafor',amount:'₦45,000'}
  const detail=paymentMeta[request.id]||paymentMeta['PR-ENG-0055']
  const requestInitials=request.requester.split(' ').map((part)=>part[0]).join('').slice(0,2)
  const close=()=>onNavigate('finance','home')
  const send=()=>{ if(code.replace(/\D/g,'').length===6) onNavigate('finance','after-payment') }
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)close()}}>
    <aside className="employee-request-drawer finance-side-drawer" role="dialog" aria-modal="true" aria-label={confirm?'Confirm payment':'Payment details'}>
      <div className="finance-drawer-topline"><span>{request.id}</span><button className="employee-drawer-close" type="button" aria-label="Close" onClick={close}>×</button></div>
      <h2 className="finance-drawer-title">{request.item}</h2>
      <div className="finance-status-line"><StatusPill>Ready to pay</StatusPill><b>{request.amount}</b></div>
      <div className="finance-detail-callout"><b>Approved by Chidi Eze</b><span>Pay {request.amount} into {request.requester}’s Bank78 account. They’re told as soon as it’s sent.</span></div>
      {!confirm?<>
        <h3 className="finance-detail-heading">Paid to</h3>
        <div className="finance-payee-lock"><b>♙ &nbsp; {request.requester.toUpperCase()}</b><span>Bank78 account •••• {detail.account}</span><small>This request pays only to {request.requester}. The account was set when they joined and can’t be changed here.</small></div>
        <div className="finance-requester"><span className="finance-avatar">{requestInitials}</span><div><b>{request.requester}</b><small>{request.requester==='Adaeze Okafor'?'Product Designer · Engineering':request.requester==='Rita Solomon'?'Engineer · Engineering':request.requester==='Tobi Alade'?'Operations':'Finance Officer · Finance'}</small></div></div>
        <div className="finance-details-grid"><div><span>Category</span><b>{detail.category}</b></div><div><span>Pays to</span><b>Account ending {detail.account}</b></div><div className="finance-detail-wide"><span>Why they asked</span><b>{detail.reason}</b></div></div>
        <h3 className="finance-detail-heading">Approval trail</h3>
        <ol className="finance-trail"><li><b>Adaeze Okafor</b><small>Sent the request · Wed, 18 Nov</small></li><li><b>Chidi Eze</b><small>Team Lead · Approved · Wed, 18 Nov</small></li><li className="is-current"><b>You</b><small>Pays from Bank78 · Ready to pay</small></li></ol>
        <p className="finance-footnote">Every payment and check is saved in the audit log.</p>
        <div className="finance-sticky-actions"><Button onClick={()=>setConfirm(true)} icon="➤">Pay {request.amount}</Button><Button variant="secondary" onClick={()=>onNavigate('finance','payments')}>Can’t pay yet</Button></div>
      </>:<>
        <h3 className="finance-detail-heading">Confirm payment</h3>
        <div className="finance-confirm-summary">{[['From','Bank78 operating account'],['To',`${request.requester.toUpperCase()} · Bank78 •••• ${detail.account}`],['Amount',request.amount],['Reference on their statement',`78R-${request.id}`]].map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
        <Field label="Code from your authenticator app" inputMode="numeric" maxLength={6} placeholder="000000" value={code} onChange={(event)=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))}/>
        <div className="finance-sticky-actions"><Button disabled={code.length!==6} onClick={send} icon={<Icon name="lock" size={15}/>}>Send {request.amount}</Button><Button variant="secondary" onClick={()=>setConfirm(false)}>Back</Button><small>Demo: any 6 digits work.</small></div>
      </>}
    </aside>
  </div>
}
export default PayOutPage
