import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { workflowApi } from '../../services/workflowApi.js'
import RequestListWorkspace from '../../components/RequestListWorkspace.jsx'

function OwnRequestsPage({ onNavigate, onSelectRequest, currentUser, refreshKey = 0 }) {
  const result = useApiResource(() => workflowApi.requests({ requesterId: currentUser?.id, page: 1, pageSize: 100 }), [currentUser?.id, refreshKey])
  const requests = apiItems(result.data)
  return <RequestListWorkspace
    requests={requests}
    totalCount={result.data?.totalCount}
    loading={result.loading}
    error={result.error}
    className="finance-own-requests"
    rowTypeLabel="Procurement"
    showMakeRequest={Boolean(currentUser?.permissions?.includes('submit_request'))}
    onMakeRequest={() => onNavigate('finance', 'make-request')}
    onOpenRequest={(request) => { onSelectRequest?.(request); onNavigate('finance', 'request-detail') }}
  />
}

export default OwnRequestsPage
