import { useMemo, useState } from 'react'
import { ChoiceChip, Metric, PageTitle, SearchInput, Surface } from '../../components/ProcurementUI.jsx'

const queue=[
  {id:'RQ-CC-0004',item:'QA automation squad reporting line',type:'Chain of command',person:'Rita Solomon',amount:'',age:'New today'},
  {id:'RQ-DA-0003',item:'Cover while I am at the QA summit',type:'Delegation of authority',person:'Rita Solomon',amount:'',age:'Waiting 1 day'},
  {id:'PR-ENG-0056',item:'USB-C docking station',type:'Procurement',person:'Adaeze Okafor',amount:'₦85,000',age:'New today'},
  {id:'PR-OPS-0028',item:'Standing desk converter',type:'Procurement',person:'Dayo Lawal',amount:'₦120,000',age:'Waiting 1 day'},
  {id:'PR-ENG-0055',item:'Whiteboard markers and flipcharts',type:'Procurement',person:'Rita Solomon',amount:'₦18,500',age:'Waiting 3 days'},
  {id:'PR-OPS-0027',item:'Postman team plan, one year',type:'Procurement',person:'Dayo Lawal',amount:'₦150,000',age:'Waiting 4 days'},
  {id:'PR-OPS-0026',item:'Ergonomic chair',type:'Procurement',person:'Rita Solomon',amount:'₦140,000',age:'Today, 8:20 AM',status:'Approved'},
  {id:'PR-ENG-0051',item:'QA lab laptop refresh',type:'Procurement',person:'Rita Solomon',amount:'₦450,000',age:'Thu, 19 Nov',status:'Approved'},
  {id:'PR-OPS-0024',item:'Zoom licences, five seats',type:'Procurement',person:'Dayo Lawal',amount:'₦90,000',age:'Thu, 19 Nov',status:'Approved'},
  {id:'PR-ENG-0057',item:'Figma team seat, one year',type:'Procurement',person:'Adaeze Okafor',amount:'₦240,000',age:'Yesterday',status:'Sent back'},
  {id:'PR-ENG-0052',item:'Annual antivirus licences',type:'Procurement',person:'Adaeze Okafor',amount:'₦620,000',age:'Mon, 2 Nov',status:'Rejected'},
]
const states=['Waiting for you','Approved','Sent back','Rejected','All']
const types=['All types','Procurement','Chain of command','Bank account opening','Delegation of authority']
function ApprovalsPage({ onNavigate }) {
  const [state,setState]=useState('Waiting for you')
  const [type,setType]=useState('All types')
  const [search,setSearch]=useState('')
  const rows=useMemo(()=>queue.filter((row)=>`${row.item} ${row.person} ${row.id} ${row.type}`.toLowerCase().includes(search.toLowerCase())&&(type==='All types'||type===row.type)&&(state==='All'||(row.status||'Waiting for you')===state)),[search,type,state])
  return <>
    <PageTitle title="Approvals" description="Requests that reach you in the approval chain."/>
    <div className="workspace-grid-four" style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:12,marginBottom:18}}><Metric label="Waiting for you" value="6" icon="◷"/><Metric label="You approved" value="8" icon="✓"/><Metric label="Sent back" value="1" icon="♧"/><Metric label="Rejected" value="1" icon="×"/></div>
    <Surface style={{padding:12}}>
      <div className="approver-queue-toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search by person or item"/><div style={{display:'flex',gap:6,overflowX:'auto',padding:'3px 2px 8px'}}>{states.map((item)=><ChoiceChip key={item} active={state===item} onClick={()=>setState(item)}>{item}</ChoiceChip>)}</div></div>
      <div style={{display:'flex',gap:6,overflowX:'auto;padding:3px 2px 8px'}}>{types.map((item)=><ChoiceChip key={item} active={type===item} onClick={()=>setType(item)}>{item}</ChoiceChip>)}</div>
      <div style={{display:'grid',gap:2,marginTop:5}}>{rows.map((row)=><button key={row.id} type="button" onClick={()=>onNavigate('approver','review-request')} style={{width:'100%',display:'grid',gridTemplateColumns:'40px minmax(0,1fr) auto 18px',alignItems:'center',gap:10,padding:'11px 10px',border:0,borderRadius:13,background:row.status&&row.status!=='Waiting for you'?'var(--surface)':'var(--mint-soft)',color:'var(--ink)',textAlign:'left',cursor:'pointer'}}><span aria-hidden="true" style={{width:34,height:34,display:'grid',placeItems:'center',borderRadius:'50%',background:'var(--mint)',fontSize:12,fontWeight:700}}>{row.person.split(' ').map((part)=>part[0]).join('').slice(0,2)}</span><span style={{minWidth:0}}><b style={{display:'block',fontSize:12,lineHeight:1.4}}>{row.item}</b><span style={{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap',marginTop:4,color:'var(--muted)',fontSize:10}}><span style={{padding:'2px 8px',borderRadius:999,background:row.type==='Procurement'?'#171717':'var(--mint)',color:row.type==='Procurement'?'var(--mint)':'var(--teal)',fontSize:9,fontWeight:650}}>{row.type}</span>{row.person}{row.amount&&` · ${row.amount}`}</span></span><b style={{fontSize:10,whiteSpace:'nowrap'}}>{row.status||row.age}</b><span aria-hidden="true" style={{color:'var(--muted)'}}>→</span></button>)}{rows.length===0&&<div style={{padding:30,textAlign:'center',color:'var(--muted)',fontSize:13}}>No requests match these filters.</div>}</div>
    </Surface>
  </>
}
export default ApprovalsPage
