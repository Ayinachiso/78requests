import { useMemo, useState } from 'react'
import { ChoiceChip, Metric, PageTitle, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestTitle } from '../../services/requestPresentation.js'

function PaymentBreakdownPage() {
  const [view, setView] = useState('All requests')
  const result = useApiResource(() => workflowApi.requests({ page: 1, pageSize: 100 }))
  const rows = apiItems(result.data)
  const total = rows.reduce((sum, row) => sum + Number(row.totalAmount ?? row.amount ?? 0), 0)
  const currency = rows[0]?.currency || 'NGN'
  const format = (value) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
  const grouped = useMemo(() => {
    const keyFor = (row) => view === 'By category' ? row.category?.name || row.category || '' : row.requester?.fullName || row.requester?.name || ''
    const map = new Map()
    rows.forEach((row) => {
      const key = keyFor(row)
      if (!key) return
      const entry = map.get(key) || { key, amount: 0, count: 0 }
      entry.amount += Number(row.totalAmount ?? row.amount ?? 0); entry.count += 1; map.set(key, entry)
    })
    return [...map.values()].sort((a, b) => b.amount - a.amount)
  }, [rows, view])
  return <>
    <PageTitle title="Breakdown" description="Summary calculated from finance data available to your account." />
    <div className="workspace-grid-four finance-metrics finance-breakdown-metrics"><Metric label="Requests returned by API" value={rows.length} icon="☷"/><Metric label="Request amounts total" value={format(total)} icon="◷"/></div>
    <Surface className="finance-breakdown-panel"><div className="finance-chip-scroll finance-breakdown-tabs">{['All requests', 'By requester', 'By category'].map((item) => <ChoiceChip key={item} active={view === item} onClick={() => setView(item)}>{item}</ChoiceChip>)}</div>
      {result.loading && <p className="finance-empty-state">Loading request data from the API…</p>}
      {result.error && <p role="alert" className="finance-empty-state">{result.error}</p>}
      {!result.loading && !result.error && rows.length === 0 && <p className="finance-empty-state">No request data is available yet.</p>}
      {!result.loading && !result.error && view === 'All requests' && rows.length > 0 && <div className="finance-list finance-payment-list">{rows.map((row) => <div key={row.id} className="finance-breakdown-row"><span className="finance-row-copy"><b>{requestTitle(row)}</b><span>{requestReference(row)} · {row.requestType || ''} · {row.status || ''}</span></span><strong>{requestMoney(row) || '—'}</strong></div>)}</div>}
      {!result.loading && !result.error && view !== 'All requests' && grouped.length > 0 && <div className="finance-breakdown-list">{grouped.map((item) => <div key={item.key} className="finance-person-row"><span className="finance-row-copy"><b>{item.key}</b><span>{item.count} request{item.count === 1 ? '' : 's'}</span><i className="finance-bar"><span style={{ width: total ? `${Math.min(100, (item.amount / total) * 100)}%` : '0%' }} /></i></span><strong>{format(item.amount)}</strong></div>)}</div>}
      {!result.loading && !result.error && view !== 'All requests' && grouped.length === 0 && <p className="finance-empty-state">The API has not returned requester or category details to group yet.</p>}
    </Surface>
  </>
}
export default PaymentBreakdownPage
