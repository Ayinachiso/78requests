import { useApiResource, apiItems } from '../../services/useApiResource.js'
import { workflowApi } from '../../services/workflowApi.js'
import RequestListWorkspace from '../../components/RequestListWorkspace.jsx'

function MyRequestsPage({ onNavigate, onSelectRequest, currentUser, role = 'approver', requestRefreshKey = 0 }) {
  const result = useApiResource(() => workflowApi.requests({ requesterId: currentUser?.id, page: 1, pageSize: 100 }), [currentUser?.id, requestRefreshKey])
  const requests = apiItems(result.data)
  const canSubmitRequest = Array.isArray(currentUser?.permissions) && currentUser.permissions.includes('submit_request')
  return <RequestListWorkspace
    requests={requests}
    totalCount={result.data?.totalCount}
    loading={result.loading}
    error={result.error}
    showMakeRequest={canSubmitRequest}
    onMakeRequest={() => onNavigate(role, 'make-request')}
    onOpenRequest={(request) => { onSelectRequest?.(request); onNavigate(role, 'request-detail') }}
  />
}

export default MyRequestsPage
