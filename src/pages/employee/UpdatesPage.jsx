import { useState } from 'react'
import { Button, PageTitle, Surface } from '../../components/ProcurementUI.jsx'

const employeeUpdates=[
  {title:'You sent Payments squad reporting line to Chidi Eze',time:'Today, 9:20 AM',unread:false},
  {title:'You sent USB-C docking station to Chidi Eze',time:'Today, 9:05 AM',unread:false},
  {title:'Finance paid Wireless keyboard and mouse. Add your receipt',time:'Today, 8:52 AM · Paid',unread:true},
  {title:'Kunle Adeyemi sent Figma team seat back with a question',time:'Yesterday, 4:15 PM · Needs you',unread:true},
  {title:'Funmi Adeyemi is away until 24 Nov. Your monitor request is waiting',time:'Yesterday, 11:30 AM · Waiting',unread:true},
  {title:'Chidi Eze approved Printer toner. Finance pays next',time:'Wed, 18 Nov · Approved',unread:false},
  {title:'Kunle Adeyemi rejected Annual antivirus licences',time:'Mon, 2 Nov · Rejected',unread:false},
]
function EmployeeUpdatesPage({ onNavigate }) {
  const [read,setRead]=useState(false)
  return <>
    <PageTitle title="Updates" description="What has happened to your requests." actions={<Button variant="quiet" onClick={()=>setRead(true)}>{read?'All caught up':'Mark all read'}</Button>} />
    <Surface style={{padding:'4px 14px'}}>{employeeUpdates.map((item,index)=><button key={item.title} type="button" onClick={()=>onNavigate('employee','request-detail')} style={{width:'100%',display:'grid',gridTemplateColumns:'10px minmax(0,1fr) 20px',alignItems:'center',gap:12,padding:'15px 5px',border:0,borderTop:index?`1px solid var(--line)`:0,background:'transparent',color:'var(--ink)',textAlign:'left',cursor:'pointer'}}><span aria-label={item.unread&&!read?'Unread':'Read'} style={{width:8,height:8,borderRadius:'50%',background:item.unread&&!read?'var(--ink)':'transparent',border:item.unread&&!read?'0':'1px solid var(--line)'}}/><span><b style={{display:'block',fontSize:13,fontWeight:item.unread&&!read?650:450,lineHeight:1.4}}>{item.title}</b><time style={{display:'block',marginTop:3,color:'var(--muted)',fontSize:11}}>{item.time}</time></span><span aria-hidden="true" style={{color:'var(--muted)'}}>→</span></button>)}</Surface>
  </>
}
export default EmployeeUpdatesPage
