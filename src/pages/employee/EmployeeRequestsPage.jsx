import { useMemo, useState } from 'react'
import { Button, ChoiceChip, PageTitle, SearchInput, StatusPill, Surface, Metric } from '../../components/ProcurementUI.jsx'

const requests = [
  { item:'Payments squad reporting line', type:'Chain of command', id:'RQ-CC-0003', detail:'Payments squad', status:'Pending', next:'With Chidi Eze' },
  { item:'Cover while I am on leave', type:'Delegation of authority', id:'RQ-DA-0002', detail:'Chidi Eze', status:'Approved', next:'Recorded' },
  { item:'27-inch monitor and arm', type:'Procurement', id:'PR-ENG-0058', detail:'IT equipment · ₦600,000', status:'Pending', next:'Funmi Adeyemi is away' },
  { item:'Figma team seat, one year', type:'Procurement', id:'PR-ENG-0057', detail:'Software · ₦240,000', status:'Returned', next:'Needs your reply' },
  { item:'USB-C docking station', type:'Procurement', id:'PR-ENG-0056', detail:'IT equipment · ₦85,000', status:'Pending', next:'With Chidi Eze' },
  { item:'Printer toner, 2 cartridges', type:'Procurement', id:'PR-ENG-0055', detail:'Stationery · ₦45,000', status:'Approved', next:'With Finance' },
  { item:'Wireless keyboard and mouse', type:'Procurement', id:'PR-ENG-0054', detail:'IT equipment · ₦32,000', status:'Paid', next:'Add your receipt' },
  { item:'Sprint demo lunch', type:'Procurement', id:'PR-ENG-0053', detail:'Events & travel · ₦95,000', status:'Paid', next:'Receipt done' },
  { item:'Annual antivirus licences', type:'Procurement', id:'PR-ENG-0052', detail:'Software · ₦620,000', status:'Rejected', next:'' },
]
const states=['All','Pending','Needs you','Approved','Rejected','Cancelled']
const types=['All types','Procurement','Chain of command','Bank account opening','Delegation of authority']
function EmployeeRequestsPage({ onNavigate }) {
  const [search,setSearch]=useState('')
  const [state,setState]=useState('All')
  const [type,setType]=useState('All types')
  const visible=useMemo(()=>requests.filter((row)=>{
    const q=`${row.item} ${row.id} ${row.type} ${row.detail}`.toLowerCase()
    const statusOk=state==='All'||(state==='Needs you'?row.status==='Returned':state==='Cancelled'?row.status==='Cancelled':row.status===state)
    return statusOk&&(type==='All types'||row.type===type)&&q.includes(search.toLowerCase())
  }),[search,state,type])
  return <>
    <PageTitle title="Requests" description="Everything you’ve asked for, and where it is now." actions={<Button onClick={()=>onNavigate('employee','make-request')} icon="＋">Make a request</Button>} />
    <div className="workspace-grid-four employee-request-metrics" style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:12,marginBottom:18}}><Metric label="All requests" value="9" icon="▤"/><Metric label="Pending" value="3" icon="◷"/><Metric label="Needs you" value="2" icon="♧"/><Metric label="Approved" value="4" icon="✓"/></div>
    <Surface style={{padding:12}}>
      <div className="employee-request-toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search your requests"/><div className="employee-state-filters">{states.map((item)=><ChoiceChip key={item} active={state===item} onClick={()=>setState(item)}>{item}</ChoiceChip>)}</div></div>
      <div className="employee-type-filters">{types.map((item)=><ChoiceChip key={item} active={type===item} onClick={()=>setType(item)}>{item}</ChoiceChip>)}</div>
      <div style={{marginTop:12}}>{visible.map((row,index)=><button key={row.id} type="button" onClick={()=>onNavigate('employee','request-detail')} style={{width:'100%',display:'grid',gridTemplateColumns:'minmax(0,1fr) auto 20px',alignItems:'center',gap:12,padding:'12px 10px',border:0,borderTop:index?`1px solid var(--line)`:0,borderRadius:12,background:row.status==='Returned'||row.next==='Add your receipt'?'var(--mint-soft)':'transparent',color:'var(--ink)',textAlign:'left',cursor:'pointer'}}><span style={{minWidth:0}}><b style={{display:'block',fontSize:13,fontWeight:600}}>{row.item}</b><span style={{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap',marginTop:4,fontSize:11,color:'var(--muted)'}}><span style={{padding:'2px 8px',borderRadius:999,background:row.type==='Procurement'?'#171717':'var(--mint)',color:row.type==='Procurement'?'var(--mint)':'var(--ink)',fontSize:10,fontWeight:650}}>{row.type}</span>{row.id} · {row.detail}</span></span><span style={{display:'grid',justifyItems:'end',gap:4}}><StatusPill>{row.status}</StatusPill><span style={{fontSize:10,color:'var(--muted)'}}>{row.next}</span></span><span aria-hidden="true" style={{color:'var(--muted)'}}>→</span></button>)}{visible.length===0&&<div style={{padding:35,textAlign:'center',color:'var(--muted)',fontSize:13}}>No requests match these filters.</div>}</div>
    </Surface>
    <p style={{margin:'12px 0 0',color:'var(--muted)',fontSize:11}}>Showing {visible.length} sample requests</p>
  </>
}
export default EmployeeRequestsPage
