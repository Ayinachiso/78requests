import { useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'

const entries=[
  ['Ifeoma Nwosu approved Excel training, 2 days. It’s ready for you to pay','Today, 9:30 AM','payment'],
  ['Your request Second monitor for reconciliations is with Ifeoma Nwosu','Wed, 18 Nov','requests'],
  ['Dayo Lawal sent a receipt for Travel to the Abuja partner meeting','Today, 10:20 AM','receipt-check'],
  ['You paid Wireless keyboard and mouse. Adaeze Okafor was told','Today, 8:52 AM','receipt-check'],
]
function FinanceUpdatesPage({ onNavigate }) {
  const [read,setRead]=useState(false)
  return <><PageTitle title="Updates" description="Payment, receipt and request activity." actions={<Button variant="secondary" onClick={()=>setRead(true)}>{read?'All caught up':'Mark all read'}</Button>}/><Surface className="finance-list-surface"><div className="finance-list">{entries.map(([title,time,target],index)=><button type="button" key={title} className={`finance-update-row ${!read&&index<2?'is-unread':''}`} onClick={()=>onNavigate('finance',target==='payment'?'payments':target)}><span className="finance-unread-dot"/><span className="finance-row-copy"><b>{title}</b><small>{time}{index===0?' · Ready to pay':''}</small></span><span className="finance-arrow">→</span></button>)}</div></Surface></>
}
export default FinanceUpdatesPage
