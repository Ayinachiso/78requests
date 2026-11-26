import { useState } from 'react'
import { Button, Field } from '../../components/ProcurementUI.jsx'

const requestTypes=[
  {name:'Procurement',description:'Buy something for work. The money is paid back into your own Bank78 account.',tag:'Pays the requester',meta:'Depends on category and amount'},
  {name:'Chain of command',description:'Set up or change who reports to whom, for example for a new product team.',tag:'Recorded as approved',meta:'3 approvers'},
  {name:'Bank account opening',description:'Open a company bank account. The people you choose must approve it first.',tag:'Recorded as approved',meta:'3 approvers'},
  {name:'Delegation of authority',description:'Let someone approve on your behalf for a set time.',tag:'Recorded as approved',meta:'2 approvers'},
]
const categories=['Stationery','Maintenance','IT equipment','Software','Events & travel','Other']
function MakeRequestPage({ onNavigate, role = 'employee' }) {
  const [type,setType]=useState('')
  const [values,setValues]=useState({item:'',category:'Stationery',amount:'',reason:''})
  const [submitted,setSubmitted]=useState(false)
  const [error,setError]=useState('')
  const update=(key)=>(event)=>setValues((v)=>({...v,[key]:event.target.value}))
  const close=()=>onNavigate(role,'home')
  const send=(event)=>{event.preventDefault();if(!values.item.trim()||!values.amount||Number(values.amount)<=0||!values.reason.trim()){setError('Add the item, amount, and a short reason to continue.');return}setError('');setSubmitted(true)}
  return <div className="employee-drawer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)close()}}>
    <aside className="employee-request-drawer" role="dialog" aria-modal="true" aria-label={submitted?'Request submitted':type?'Make a request':'What kind of request?'}>
      <div className="employee-drawer-heading"><div><h2>{submitted?'Request sent':type?'Make a request':'What kind of request?'}</h2>{!type&&!submitted&&<p>The type decides the form and who approves.</p>}</div><button type="button" className="employee-drawer-close" aria-label="Close" onClick={close}>×</button></div>
      {!type&&!submitted&&<div className="employee-type-cards">{requestTypes.map((item)=><button key={item.name} type="button" onClick={()=>setType(item.name)} className="employee-type-card"><b>{item.name}</b><span>{item.description}</span><span className="employee-type-card-meta"><strong>● {item.tag}</strong><span>{item.meta}</span></span></button>)}</div>}
      {type==='Procurement'&&!submitted&&<form onSubmit={send} className="employee-request-form">
        <div className="employee-request-type-row"><span className="employee-type-pill">Procurement</span><Button type="button" variant="secondary" onClick={()=>setType('')}>Change type</Button></div>
        <Field label="What do you need?" placeholder="e.g. Laptop charger" value={values.item} onChange={update('item')}/>
        <div className="employee-form-pair"><Field as="select" label="Category" value={values.category} onChange={update('category')} options={categories}/><Field label="Amount (₦)" type="number" min="1" placeholder="0" value={values.amount} onChange={update('amount')}/></div>
        <Field as="textarea" label="Why do you need it?" value={values.reason} onChange={update('reason')} style={{minHeight:64,padding:12,resize:'vertical'}}/>
        <div><label className="employee-upload-button">⇧ <span>Add a quote</span><input type="file" accept=".pdf,.jpg,.jpeg,.png"/></label><span className="employee-optional">Optional</span></div>
        <section className="employee-route-section"><h3>Where it goes</h3><div className="employee-approval-route"><div><i>1</i><span><b>Chidi Eze</b><small>Team Lead</small></span></div><div><i>✓</i><span><b>Finance Officer</b><small>Pays from Bank78</small></span></div></div></section>
        <div className="employee-account-note">♙ &nbsp; Paid only to you, into your own Bank78 account •••• 2291. Not to a team lead or anyone else.</div>
        <p className="employee-policy-note">For {values.category}, requests over ₦100,000 also go to the Staff Engineer and Head of Engineering.</p>
        {error&&<p role="alert" className="employee-form-error">{error}</p>}
        <Button type="submit" className="employee-submit-button">➤ &nbsp; Send request</Button>
      </form>}
      {type&&type!=='Procurement'&&!submitted&&<div className="employee-request-placeholder"><p>The {type.toLowerCase()} request form is ready for the demo flow.</p><Button onClick={()=>setSubmitted(true)}>Continue</Button><Button variant="secondary" onClick={()=>setType('')}>Choose another type</Button></div>}
      {submitted&&<div className="employee-request-success"><span>✓</span><h3>Your request is on its way</h3><p>This demo request is ready for the approval flow. You can follow its progress from Requests.</p><Button onClick={()=>onNavigate(role,role==='approver'?'my-requests':role==='finance'?'own-requests':'requests')}>View requests</Button></div>}
    </aside>
  </div>
}
export default MakeRequestPage
