import { useState } from 'react'
import { Button, Field, StatusPill } from '../../components/ProcurementUI.jsx'

const request={id:'PR-ENG-0056',type:'Procurement',item:'USB-C docking station',status:'Waiting for you',submitted:'Today, 9:05 AM',requester:'Adaeze Okafor',role:'Product Designer · Engineering',amount:'₦85,000',category:'IT equipment',account:'Adaeze Okafor, Bank78 account',quote:'dock-quote.pdf',reason:'My current dock fails on the second monitor. This one supports both.'}
function ReviewRequestPage({ onNavigate, onAction }) {
  const [decision,setDecision]=useState('')
  const [reason,setReason]=useState('')
  const [error,setError]=useState('')
  const close=()=>onNavigate('approver','home')
  const finish=()=>{if(decision!=='approve'&&!reason.trim()){setError('Add a reason so the requester knows what to change.');return}const action=decision==='approve'?'Request approved':decision==='return'?'Request returned for changes':'Request declined';setDecision('');onAction(action);onNavigate('approver','approvals')}
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)close()}}>
    <aside className="employee-request-drawer approver-review-drawer" role="dialog" aria-modal="true" aria-label="Review request">
      <div className="employee-drawer-heading"><span style={{fontSize:12,color:'var(--muted)'}}>{request.id}</span><button type="button" className="employee-drawer-close" aria-label="Close review" onClick={close}>×</button></div>
      <span className="employee-type-pill">{request.type}</span><h2 style={{margin:'12px 0 10px',font:'700 20px Sora,sans-serif'}}>{request.item}</h2>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:18}}><StatusPill>{request.status}</StatusPill><span style={{fontSize:11,color:'var(--muted)'}}>{request.submitted}</span></div>
      <div className="approver-reason-callout"><b>Why it came to you</b><span>Every equipment request goes through the Team Lead.</span></div>
      <div className="approver-requester"><span aria-hidden="true">AO</span><div><b>{request.requester}</b><small>{request.role}</small></div></div>
      <div className="approver-details-grid"><div><span>Amount</span><b>{request.amount}</b></div><div><span>Category</span><b>{request.category}</b></div><div className="approver-detail-wide"><span>Paid to</span><b>{request.account}</b></div></div>
      <button type="button" className="approver-quote-row" onClick={()=>onAction('Open supplier quote')}>▤ &nbsp; {request.quote}<b>View</b></button>
      <div className="approver-justification"><span>Why they need it</span><p>{request.reason}</p></div>
      <section className="approver-route"><h3>Where it is now</h3>{[['You','Team Lead · Waiting for you'],['Zainab Musa','Staff Engineer'],['Kunle Adeyemi','Head of Engineering'],['Finance Officer','Pays from Bank78']].map(([name,detail],index)=><div key={name}><i className={index===0?'is-current':''}>{index===0?'•':''}</i><span><b>{name}</b><small>{detail}</small></span></div>)}</section>
      <div className="approver-decision-area">{decision?<><Field as="textarea" label={decision==='approve'?'Note (optional)':'Reason'} placeholder="Write a clear note for the requester" value={reason} error={error} onChange={(event)=>{setReason(event.target.value);setError('')}} style={{minHeight:74,padding:11,resize:'vertical'}}/><div style={{display:'flex',gap:8,marginTop:9}}><Button variant="secondary" style={{flex:1}} onClick={()=>{setDecision('');setError('')}}>Cancel</Button><Button style={{flex:1}} onClick={finish}>{decision==='approve'?'Confirm approval':decision==='return'?'Send back':'Confirm reject'}</Button></div></>:<><Button onClick={()=>setDecision('approve')} style={{width:'100%'}}>✓ &nbsp; Approve</Button><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:8}}><Button variant="secondary" onClick={()=>{setDecision('return');setReason('')}}>Ask a question</Button><Button variant="secondary" onClick={()=>{setDecision('decline');setReason('')}}>Reject</Button></div></>}</div>
    </aside>
  </div>
}
export default ReviewRequestPage
