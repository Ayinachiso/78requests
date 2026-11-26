import { useState } from 'react'
import { ChoiceChip, Metric, PageTitle, Surface } from '../../components/ProcurementUI.jsx'

const people=[
  ['Rita Solomon','Engineering · 1 payment · account 7740','₦210,000',100],
  ['Adaeze Okafor','Engineering · 3 payments · account 2291','₦172,000',82],
  ['Dayo Lawal','Engineering · 1 payment · account 6619','₦150,000',71],
  ['You (Bola Adewale)','You · 2 payments · account 4410','₦148,000',70],
  ['Tobi Alade','Operations · 2 payments · account 5518','₦114,000',54],
  ['Chidi Eze','Engineering · 1 payment · account 8032','₦70,000',33],
]
const categories=[['IT equipment','₦290,000',100],['Software','₦210,000',72],['Events & travel','₦215,000',74],['Stationery','₦149,000',51]]
function PaymentBreakdownPage() {
  const [view,setView]=useState('By person')
  const data=view==='By category'?categories:people
  return <>
    <PageTitle title="Breakdown" description="Every approved payment, and where the money went."/>
    <div className="workspace-grid-four finance-metrics finance-breakdown-metrics"><Metric label="Approved · 10 requests" value="₦864,000" icon="☷"/><Metric label="Paid out · 6 payments" value="₦425,000" icon="➤"/><Metric label="Still to pay · 4 waiting" value="₦439,000" icon="◷"/><Metric label="Returned · ₦4,000 still due" value="₦8,100" icon="♧"/></div>
    <Surface className="finance-breakdown-panel"><div className="finance-chip-scroll finance-breakdown-tabs">{['By person','By category','All payments'].map((item)=><ChoiceChip key={item} active={view===item} onClick={()=>setView(item)}>{item}</ChoiceChip>)}</div>
      {view==='All payments'?<div className="finance-list finance-payment-list">{[['Printer toner, 2 cartridges','Adaeze Okafor · Stationery · account 2291','₦45,000'],['Online course, test automation','Rita Solomon · Software · account 7740','₦210,000'],['Wireless keyboard and mouse','Adaeze Okafor · IT equipment · account 2291','₦32,000'],['Cleaning supplies for the floor','Tobi Alade · Stationery · account 5518','₦64,000']].map(([name,detail,amount])=><div key={name} className="finance-breakdown-row"><span className="finance-row-copy"><b>{name}</b><span>{detail}</span></span><strong>{amount}</strong></div>)}</div>:<div className="finance-breakdown-list">{data.map(([name,detail,amount,percent])=><div key={name} className="finance-person-row"><span className="finance-avatar">{name.split(' ').map((part)=>part[0]).join('').slice(0,2)}</span><span className="finance-row-copy"><b>{name}</b><span>{detail}</span><i className="finance-bar"><span style={{width:`${percent}%`}}/></i></span><strong>{amount}</strong></div>)}</div>}
    </Surface>
  </>
}
export default PaymentBreakdownPage
