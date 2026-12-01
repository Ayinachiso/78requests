import { PageTitle, StatusPill, Surface } from '../../components/ProcurementUI.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { requestMoney, requestReference, requestStatus, requestTitle } from '../../services/requestPresentation.js'

function MyRequestsPage({ onNavigate, onSelectRequest, currentUser }) {
  const result = useApiResource(() => workflowApi.requests({ requesterId: currentUser?.id, page: 1, pageSize: 100 }), [currentUser?.id])
  const rows = apiItems(result.data)
  return <><PageTitle title="My requests" description="Requests submitted from your account."/><Surface>
    {result.loading && <p>Loading requests from the API…</p>}
    {result.error && <p role="alert">{result.error}</p>}
    {!result.loading && !result.error && rows.length === 0 && <p>No requests have been submitted from your account yet.</p>}
    {rows.map((row) => <button type="button" key={row.id} className="finance-payment-row" onClick={() => { onSelectRequest?.(row); onNavigate('approver', 'request-detail') }}><span className="finance-row-copy"><b>{requestTitle(row)}</b><span>{requestReference(row)} · {row.requestType || ''} · {requestMoney(row)}</span></span><StatusPill>{requestStatus(row)}</StatusPill></button>)}
  </Surface></>
}
export default MyRequestsPage
