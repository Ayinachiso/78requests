import { useState } from 'react'
import { Button, ChoiceChip, PageTitle, SearchInput, StatusPill, Surface } from '../../components/ProcurementUI.jsx'

const requests=[
  {id:'RQ-BA-0001',item:'Operations account, Lagos office',type:'Bank account opening',detail:'Operations account',status:'Pending',next:'With Kunle Adeyemi'},
  {id:'PR-FIN-0009',item:'Second monitor for reconciliations',type:'Procurement',detail:'IT equipment · ₦180,000',status:'Pending',next:'With Ifeoma Nwosu'},
  {id:'PR-FIN-0008',item:'Excel training, 2 days',type:'Procurement',detail:'Events & travel · ₦120,000',status:'Approved',next:'With Finance'},
  {id:'PR-FIN-0006',item:'Calculator and desk organiser',type:'Procurement',detail:'Stationery · ₦28,000',status:'Paid',next:'Receipt done'},
]
const states=['All','Pending','Needs you','Approved','Rejected','Cancelled']
const kinds=['All types','Procurement','Chain of command','Bank account opening','Delegation of authority']
function OwnRequestsPage({ onNavigate }) {
  const [filter,setFilter]=useState('All'),[kind,setKind]=useState('All types'),[search,setSearch]=useState('')
  const shown=requests.filter((item)=>filter==='All'||item.status===filter).filter((item)=>kind==='All types'||item.type===kind).filter((item)=>`${item.item} ${item.id} ${item.detail}`.toLowerCase().includes(search.toLowerCase()))
  return <>
    <PageTitle title="Requests" description="Everything you’ve asked for, and where it is now." actions={<Button onClick={()=>onNavigate('finance','make-request')} icon="＋">Make a request</Button>}/>
    <div className="workspace-grid-four finance-metrics finance-page-metrics"><button type="button" className={`finance-count-card ${filter==='All'?'is-selected':''}`} onClick={()=>setFilter('All')}><span className="finance-count-icon">☷</span><span>All requests</span><b>4</b></button><button type="button" className="finance-count-card" onClick={()=>setFilter('Pending')}><span className="finance-count-icon">◷</span><span>Pending</span><b>2</b></button><button type="button" className="finance-count-card" onClick={()=>setFilter('Needs you')}><span className="finance-count-icon">♧</span><span>Needs you</span><b>0</b></button><button type="button" className="finance-count-card" onClick={()=>setFilter('Approved')}><span className="finance-count-icon">✓</span><span>Approved</span><b>2</b></button></div>
    <Surface className="finance-list-surface"><div className="finance-filter-row"><SearchInput value={search} onChange={setSearch} placeholder="Search your requests"/><div className="finance-chip-scroll">{states.map((item)=><ChoiceChip key={item} active={filter===item} onClick={()=>setFilter(item)}>{item}</ChoiceChip>)}</div></div><div className="finance-chip-scroll finance-type-filters">{kinds.map((item)=><ChoiceChip key={item} active={kind===item} onClick={()=>setKind(item)}>{item}</ChoiceChip>)}</div>
      <div className="finance-list">{shown.map((item)=><button type="button" key={item.id} className="finance-payment-row" onClick={()=>onNavigate('finance','breakdown')}><span className="finance-row-copy"><b>{item.item}</b><span><i>{item.type}</i>{item.id} · {item.detail}</span></span><span className="finance-row-status"><StatusPill>{item.status}</StatusPill><small>{item.next}</small></span><span className="finance-arrow">→</span></button>)}</div>
      {!shown.length&&<p className="finance-empty-state">No requests match these filters.</p>}
    </Surface>
  </>
}
export default OwnRequestsPage
