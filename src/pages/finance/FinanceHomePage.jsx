import { useState } from 'react'
import { Button, Metric, PageTitle, Surface, StatusPill } from '../../components/ProcurementUI.jsx'
import { tokens } from '../../styles/tokens.js'

const readyToPay = [
  { id:'PR-ENG-0055', item:'Printer toner, 2 cartridges', requester:'Adaeze Okafor', amount:'₦45,000' },
  { id:'PR-ENG-0052', item:'Online course, test automation', requester:'Rita Solomon', amount:'₦210,000' },
  { id:'PR-OPS-0021', item:'Cleaning supplies for the floor', requester:'Tobi Alade', amount:'₦64,000' },
  { id:'PR-FIN-0008', item:'Excel training, 2 days', requester:'Your request', amount:'₦120,000' },
]
const checks = [
  { id:'PR-OPS-0024', item:'Travel to the Abuja partner meeting', requester:'Dayo Lawal', amount:'₦150,000', status:'Check receipt' },
  { id:'PR-OPS-0022', item:'Team lunch for the ops review', requester:'Tobi Alade', amount:'₦4,000', status:'Refund due' },
]
const ownRequests = [
  { id:'RQ-BA-0001', item:'Operations account, Lagos office', detail:'Bank account opening · Operations account', status:'Pending', next:'With Kunle Adeyemi' },
  { id:'PR-FIN-0009', item:'Second monitor for reconciliations', detail:'Procurement · IT equipment · ₦180,000', status:'Pending', next:'With Ifeoma Nwosu' },
  { id:'PR-FIN-0008', item:'Excel training, 2 days', detail:'Procurement · Events & travel · ₦120,000', status:'Approved', next:'With Finance' },
]

function RequestRow({ item, action, onClick, status = 'Ready to pay' }) {
  return <button type="button" onClick={()=>onClick?.(item)} className="finance-request-row">
    <span className="finance-avatar" aria-hidden="true">{item.requester.split(' ').map((part)=>part[0]).join('').slice(0,2)}</span>
    <span className="finance-row-copy"><b>{item.item}</b><span><i>Procurement</i>{item.requester} · <strong>{item.amount}</strong></span></span>
    <span className="finance-row-status"><StatusPill>{status}</StatusPill>{action && <small>{action}</small>}</span><span className="finance-arrow" aria-hidden="true">→</span>
  </button>
}

function FinanceHomePage({ onNavigate, onSelectPayment }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-finance') !== 'true' } catch { return true } })
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-finance','true') } catch { /* This hint can be dismissed for the current session. */ } }
  const toPay = (item) => { onSelectPayment(item); onNavigate('finance','pay-out') }
  return <>
    <PageTitle eyebrow="Finance · Finance Officer" title="Good morning, Bola" description="4 payments are ready, ₦439,000 in total." actions={<><Button onClick={()=>onNavigate('finance','payments')} icon="➤">Go to payments</Button><Button variant="secondary" onClick={()=>onNavigate('finance','make-request')} icon="＋">Make a request</Button></>} />
    {showInstall&&<Surface className="employee-install-banner" style={{display:'flex',alignItems:'center',gap:16,marginBottom:18,padding:'16px 20px',background:tokens.mintSoft,borderColor:tokens.mintSoft}}><span aria-hidden="true" style={{width:44,height:44,flex:'0 0 auto',display:'grid',placeItems:'center',borderRadius:'50%',background:tokens.mint,fontSize:24}}>＋</span><div style={{flex:1,minWidth:0}}><b style={{fontSize:14}}>Add 78 Requests to your home screen</b><p style={{margin:'6px 0 0',fontSize:12,lineHeight:1.6}}>1. iPhone: tap Share, then “Add to Home Screen”<br/>2. Android: tap the menu, then “Install app”</p></div><Button variant="secondary" onClick={dismissInstall}>Got it</Button></Surface>}
    <div className="workspace-grid-four finance-metrics">
      <Metric label="To pay" value="4" note="₦439,000" icon="◷"/><Metric label="Paid today" value="1" note="₦32,000" icon="✓"/><Metric label="To check" value="1" note="Receipts" icon="▤"/><Metric label="Refunds due" value="1" note="₦4,000" icon="♧"/>
    </div>
    <div className="workspace-grid-two finance-home-panels">
      <Surface className="finance-panel"><div className="finance-section-heading"><h2>Ready to pay</h2><Button variant="secondary" onClick={()=>onNavigate('finance','payments')}>See all</Button></div><div className="finance-list">{readyToPay.slice(0,3).map((item)=><RequestRow key={item.id} item={item} onClick={toPay}/>)}</div></Surface>
      <Surface className="finance-panel"><div className="finance-section-heading"><h2>Needs checking</h2></div><div className="finance-list">{checks.map((item)=><RequestRow key={item.id} item={item} status={item.status} onClick={(selected)=>{onSelectPayment(selected);onNavigate('finance','receipt-check')}}/>)}</div></Surface>
      <Surface className="finance-own-panel"><div className="finance-section-heading"><h2>Your requests</h2><Button variant="secondary" onClick={()=>onNavigate('finance','own-requests')}>See all</Button></div>{ownRequests.map((item)=><button type="button" key={item.id} className="finance-own-row" onClick={()=>onNavigate('finance','own-requests')}><span><b>{item.item}</b><small><i>{item.detail.split(' · ')[0]}</i>{item.id} · {item.detail.split(' · ').slice(1).join(' · ')}</small></span><span className="finance-row-status"><StatusPill>{item.status}</StatusPill><small>{item.next}</small></span><span className="finance-arrow">→</span></button>)}</Surface>
    </div>
  </>
}
export default FinanceHomePage
