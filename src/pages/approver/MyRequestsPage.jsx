import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { workflowApi } from '../../services/workflowApi.js'
import RequestListWorkspace from '../../components/RequestListWorkspace.jsx'

function MyRequestsPage({ onNavigate, onSelectRequest, currentUser }) {
  const result = useApiResource(() => workflowApi.requests({ requesterId: currentUser?.id, page: 1, pageSize: 100 }), [currentUser?.id])
  const requests = apiItems(result.data)
  return <RequestListWorkspace
    requests={requests}
    totalCount={result.data?.totalCount}
    loading={result.loading}
    error={result.error}
    onMakeRequest={() => onNavigate('approver', 'make-request')}
    onOpenRequest={(request) => { onSelectRequest?.(request); onNavigate('approver', 'request-detail') }}
  />
}

export default MyRequestsPage
