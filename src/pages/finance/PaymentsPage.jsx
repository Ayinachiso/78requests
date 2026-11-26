import { useMemo, useState } from 'react'
import { Button, ChoiceChip, PageTitle, SearchInput, StatusPill, Surface } from '../../components/ProcurementUI.jsx'

const items = [
  { id:'PR-ENG-0055', item:'Printer toner, 2 cartridges', requester:'Adaeze Okafor', category:'IT equipment', type:'Procurement', amount:'₦45,000', status:'Ready to pay', tab:'To pay' },
  { id:'PR-ENG-0052', item:'Online course, test automation', requester:'Rita Solomon', category:'Software', type:'Procurement', amount:'₦210,000', status:'Ready to pay', tab:'To pay' },
  { id:'PR-OPS-0021', item:'Cleaning supplies for the floor', requester:'Tobi Alade', category:'Stationery', type:'Procurement', amount:'₦64,000', status:'Ready to pay', tab:'To pay' },
  { id:'PR-FIN-0008', item:'Excel training, 2 days', requester:'Your request', category:'Events & travel', type:'Procurement', amount:'₦120,000', status:'Ready to pay', tab:'To pay' },
  { id:'PR-ENG-0054', item:'Wireless keyboard and mouse', requester:'Adaeze Okafor', category:'IT equipment', type:'Procurement', amount:'₦32,000', status:'Waiting for receipt', tab:'Waiting for receipt' },
  { id:'PR-OPS-0019', item:'Ergonomic chair for the meeting room', requester:'Tobi Alade', category:'Furniture', type:'Procurement', amount:'₦88,000', status:'Waiting for receipt', tab:'Waiting for receipt' },
  { id:'PR-OPS-0024', item:'Travel to the Abuja partner meeting', requester:'Dayo Lawal', category:'Events & travel', type:'Procurement', amount:'₦150,000', status:'To check', tab:'To check' },
  { id:'PR-OPS-0022', item:'Team lunch for the ops review', requester:'Tobi Alade', category:'Events & travel', type:'Procurement', amount:'₦4,000', status:'Refund due', tab:'Refunds' },
  { id:'PR-ENG-0051', item:'USB-C hub', requester:'Adaeze Okafor', category:'IT equipment', type:'Procurement', amount:'₦28,000', status:'Paid', tab:'Closed' },
]
const states=['To pay','Waiting for receipt','To check','Refunds','Closed','All']
const types=['All types','Procurement','Chain of command','Bank account opening','Delegation of authority']

function PaymentsPage({ onNavigate, onSelectPayment }) {
  const [filter,setFilter]=useState('To pay')
  const [kind,setKind]=useState('All types')
  const [search,setSearch]=useState('')
  const rows=useMemo(()=>items.filter((row)=>filter==='All'||row.tab===filter).filter((row)=>kind==='All types'||row.type===kind).filter((row)=>`${row.id} ${row.item} ${row.requester} ${row.category}`.toLowerCase().includes(search.toLowerCase())),[filter,kind,search])
  const open=(row)=>{onSelectPayment(row);onNavigate('finance',row.status==='Ready to pay'?'pay-out':'receipt-check')}
  const counts=[['To pay','4'],['Waiting for receipt','2'],['To check','1'],['Refunds','1']]
  return <>
    <PageTitle title="Payments" description="Pay approved requests, then check receipts and refunds." actions={<Button onClick={()=>onNavigate('finance','make-request')} icon="＋">Make a request</Button>}/>
    <div className="workspace-grid-four finance-metrics finance-page-metrics">{counts.map(([label,value],index)=><button key={label} type="button" className={`finance-count-card ${filter===label?'is-selected':''}`} onClick={()=>setFilter(label)}><span className="finance-count-icon">{['◷','➤','▤','♧'][index]}</span><span>{label}</span><b>{value}</b></button>)}</div>
    <Surface className="finance-list-surface">
      <div className="finance-filter-row"><SearchInput value={search} onChange={setSearch} placeholder="Search by person or item"/><div className="finance-chip-scroll">{states.map((value)=><ChoiceChip key={value} active={filter===value} onClick={()=>setFilter(value)}>{value}</ChoiceChip>)}</div></div>
      <div className="finance-chip-scroll finance-type-filters">{types.map((value)=><ChoiceChip key={value} active={kind===value} onClick={()=>setKind(value)}>{value}</ChoiceChip>)}</div>
      <div className="finance-list finance-payment-list">{rows.map((row)=><button type="button" key={row.id} className="finance-payment-row" onClick={()=>open(row)}><span className="finance-row-copy"><b>{row.item}</b><span><i>{row.status==='Ready to pay'?'Procurement':row.tab}</i>{row.id} · {row.category} · <strong>{row.amount}</strong></span></span><span className="finance-row-status"><StatusPill>{row.status}</StatusPill><small>{row.tab==='To pay'?'':row.tab==='Waiting for receipt'?'Awaiting receipt':row.tab==='Refunds'?'Refund due':''}</small></span><span className="finance-arrow" aria-hidden="true">→</span></button>)}</div>
      {rows.length===0&&<p className="finance-empty-state">No payments match these filters.</p>}
    </Surface>
    <p className="finance-footnote">Demo payment records are sample data for the finance walkthrough.</p>
  </>
}
export default PaymentsPage
