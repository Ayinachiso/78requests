import { useEffect, useState } from 'react'
import RequestListWorkspace from '../../components/RequestListWorkspace.jsx'
import { workflowApi } from '../../services/workflowApi.js'
import { isApiConfigured } from '../../services/apiClient.js'
import { apiItems } from '../../services/useApiResource.js'

function RequestsPage({ onNavigate, onSelectRequest, currentUser, showMakeRequest = true, refreshKey = 0, title = 'Requests', description = 'Everything you’ve asked for, and where it is now.' }) {
  const [requests, setRequests] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isApiConfigured()) { setLoading(false); return undefined }
    let active = true
    workflowApi.requests({ page: 1, pageSize: 100 })
      .then((result) => { if (active) { setRequests(apiItems(result)); setTotalCount(result?.totalCount || 0) } })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load requests.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refreshKey])

  return <RequestListWorkspace
    requests={requests}
    totalCount={totalCount}
    loading={loading}
    error={error}
    title={title}
    description={description}
    showMakeRequest={Boolean(showMakeRequest && currentUser?.permissions?.includes('submit_request'))}
    onMakeRequest={() => onNavigate('make-request')}
    onOpenRequest={(request) => { onSelectRequest?.(request); onNavigate('request-detail') }}
  />
}

export default RequestsPage
