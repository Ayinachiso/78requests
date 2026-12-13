import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { workflowApi } from '../../services/workflowApi.js'
import RequestListWorkspace from '../../components/RequestListWorkspace.jsx'

function OwnRequestsPage({ onNavigate, onSelectRequest, currentUser }) {
  const result = useApiResource(() => workflowApi.requests({ requesterId: currentUser?.id, page: 1, pageSize: 100 }), [currentUser?.id])
  const requests = apiItems(result.data)
  return <RequestListWorkspace
    requests={requests}
    totalCount={result.data?.totalCount}
    loading={result.loading}
    error={result.error}
    className="finance-own-requests"
    rowTypeLabel="Procurement"
    onMakeRequest={() => onNavigate('finance', 'make-request')}
    onOpenRequest={(request) => { onSelectRequest?.(request); onNavigate('finance', 'request-detail') }}
  />
}

export default OwnRequestsPage
