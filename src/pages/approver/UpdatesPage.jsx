import { useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'

const entries=[
  ['Adaeze Okafor sent you USB-C docking station','Today, 9:05 AM · Waiting for you',true],
  ['Dayo Lawal sent you Standing desk converter','Yesterday, 3:40 PM · Waiting for you',true],
  ['Rita Solomon sent you Whiteboard markers and flipcharts','Tue, 17 Nov · Waiting for you',true],
  ['Dayo Lawal sent you Postman team plan, one year','Mon, 16 Nov · Waiting for you',true],
  ['You approved Ergonomic chair','Today, 8:20 AM · Approved',false],
  ['You approved QA lab laptop refresh','Thu, 19 Nov · Approved',false],
  ['You returned Figma team seat, one year with a question','Yesterday · Sent back',false],
]
function ApproverUpdatesPage({ onNavigate }) {
  const [read,setRead]=useState(false)
  return <><PageTitle title="Updates" description="Recent changes to requests in your approval chain." actions={<Button variant="quiet" onClick={()=>setRead(true)}>{read?'All caught up':'Mark all read'}</Button>}/><Surface style={{padding:'4px 14px'}}>{entries.map(([title,time,unread],index)=><button key={title} type="button" onClick={()=>onNavigate('approver','review-request')} style={{width:'100%',display:'grid',gridTemplateColumns:'10px minmax(0,1fr) 20px',alignItems:'center',gap:12,padding:'15px 5px',border:0,borderTop:index?`1px solid var(--line)`:0,background:'transparent',color:'var(--ink)',textAlign:'left',cursor:'pointer'}}><span aria-label={unread&&!read?'Unread':'Read'} style={{width:8,height:8,borderRadius:'50%',background:unread&&!read?'var(--ink)':'transparent',border:unread&&!read?'0':'1px solid var(--line)'}}/><span><b style={{display:'block',fontSize:13,fontWeight:unread&&!read?650:450,lineHeight:1.4}}>{title}</b><time style={{display:'block',marginTop:3,color:'var(--muted)',fontSize:11}}>{time}</time></span><span aria-hidden="true" style={{color:'var(--muted)'}}>→</span></button>)}</Surface></>
}
export default ApproverUpdatesPage
