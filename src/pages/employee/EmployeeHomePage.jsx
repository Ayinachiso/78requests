import { useState } from 'react'
import { Button, Metric, PageTitle, Surface, StatusPill } from '../../components/ProcurementUI.jsx'
import { tokens } from '../../styles/tokens.js'
import { updates } from '../../data/roleDemoData.js'

const sampleRequests = [
  { item:'Payments squad reporting line', type:'Chain of command', id:'RQ-CC-0003', detail:'Payments squad', status:'Pending', next:'With Chidi Eze' },
  { item:'Cover while I am on leave', type:'Delegation of authority', id:'RQ-DA-0002', detail:'Chidi Eze', status:'Approved', next:'Recorded' },
  { item:'27-inch monitor and arm', type:'Procurement', id:'PR-ENG-0058', detail:'IT equipment · ₦600,000', status:'Pending', next:'Funmi Adeyemi is away' },
  { item:'Figma team seat, one year', type:'Procurement', id:'PR-ENG-0057', detail:'Software · ₦240,000', status:'Returned', next:'Needs your reply' },
  { item:'USB-C docking station', type:'Procurement', id:'PR-ENG-0056', detail:'IT equipment · ₦85,000', status:'Pending', next:'With Chidi Eze' },
]

function EmployeeHomePage({ onNavigate }) {
  const [showInstall, setShowInstall] = useState(() => { try { return localStorage.getItem('78requests-install-dismissed-employee') !== 'true' } catch { return true } })
  const [showUpdates, setShowUpdates] = useState(false)
  const dismissInstall = () => { setShowInstall(false); try { localStorage.setItem('78requests-install-dismissed-employee','true') } catch { /* Session-only dismissal is fine. */ } }
  return <>
    <PageTitle eyebrow="Engineering · Engineer" title="Good morning, Adaeze" description="2 requests need something from you. The rest are moving." actions={<Button onClick={()=>onNavigate('employee','make-request')} icon="＋">Make a request</Button>} />
    {showInstall&&<Surface className="employee-install-banner" style={{display:'flex',alignItems:'center',gap:16,marginBottom:18,padding:'16px 20px',background:'var(--mint-soft)',borderColor:'var(--mint-soft)'}}><span aria-hidden="true" style={{width:44,height:44,flex:'0 0 auto',display:'grid',placeItems:'center',borderRadius:'50%',background:'var(--mint)',fontSize:24}}>＋</span><div style={{flex:1,minWidth:0}}><b style={{fontSize:14}}>Add 78 Requests to your home screen</b><p style={{margin:'6px 0 0',fontSize:12,lineHeight:1.6}}>1. iPhone: tap Share, then “Add to Home Screen”<br/>2. Android: tap the menu, then “Install app”</p></div><Button variant="secondary" onClick={dismissInstall}>Got it</Button></Surface>}
    <div className="workspace-grid-four" style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:12,marginBottom:18}}>
      <Metric label="Pending" value="3" icon="◷"/><Metric label="Needs you" value="2" icon="♧"/><Metric label="Approved" value="4" icon="✓"/><Metric label="Rejected" value="1" icon="×"/>
    </div>
    <Surface className="employee-recent-panel" style={{padding:18}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:10}}><h2 style={{margin:0,font:'700 18px Sora,sans-serif',letterSpacing:'-.03em'}}>Recent requests</h2><Button variant="secondary" onClick={()=>onNavigate('employee','requests')}>See all</Button></div>
      {sampleRequests.map((request,index)=><button key={request.id} type="button" onClick={()=>onNavigate('employee','request-detail')} style={{width:'100%',display:'grid',gridTemplateColumns:'minmax(0,1fr) auto 18px',alignItems:'center',gap:14,padding:'12px 10px',border:0,borderTop:index?`1px solid var(--line)`:0,borderRadius:12,background:request.status==='Returned'?'var(--mint-soft)':'transparent',color:'var(--ink)',textAlign:'left',cursor:'pointer'}}><span style={{minWidth:0}}><b style={{display:'block',fontSize:13,fontWeight:600}}>{request.item}</b><span style={{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap',marginTop:4,fontSize:11,color:'var(--muted)'}}><span style={{padding:'2px 8px',borderRadius:999,background:request.type==='Procurement'?'#171717':'var(--mint)',color:request.type==='Procurement'?'var(--mint)':'var(--ink)',fontSize:10,fontWeight:650}}>{request.type}</span>{request.id} · {request.detail}</span></span><span style={{display:'grid',justifyItems:'end',gap:4}}><StatusPill>{request.status}</StatusPill><span style={{fontSize:10,color:request.status==='Returned'?'var(--ink)':'var(--muted)',fontWeight:request.status==='Returned'?600:400}}>{request.next}</span></span><span aria-hidden="true" style={{color:'var(--muted)'}}>→</span></button>)}
    </Surface>
    <div style={{marginTop:15,display:'flex',justifyContent:'flex-end'}}><Button variant="quiet" onClick={()=>setShowUpdates((open)=>!open)} aria-expanded={showUpdates}>Updates · 3</Button></div>
    {showUpdates&&<Surface style={{maxWidth:390,marginLeft:'auto',marginTop:8,padding:16}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}><b>Updates</b><Button variant="quiet" onClick={()=>onNavigate('employee','updates')}>See all updates</Button></div>{updates.slice(0,4).map((entry)=><div key={entry.title} style={{padding:'10px 0',borderTop:`1px solid var(--line)`,fontSize:12}}><b>{entry.title}</b><div style={{marginTop:3,color:'var(--muted)'}}>{entry.detail}</div></div>)}</Surface>}
    <p style={{margin:'12px 0 0',color:tokens.muted,font:'400 11px Inter,sans-serif'}}>Sample workspace view · Live request data will appear here when the backend is connected.</p>
  </>
}
export default EmployeeHomePage
