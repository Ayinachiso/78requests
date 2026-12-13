import { workflowApi } from '../../services/workflowApi.js'
import { apiItems } from '../../services/useApiResource.js'
import { requestReference, requestTitle } from '../../services/requestPresentation.js'

function decisionKind(action) {
  const value = String(action || '').toLowerCase().replace(/[^a-z]/g, '')
  if (value.includes('approv')) return 'Approved'
  if (value.includes('reject')) return 'Rejected'
  if (value.includes('return') || value.includes('moreinfo') || value.includes('question')) return 'Sent back'
  return ''
}

function actorIdOf(decision) {
  return decision?.actorId ?? decision?.ActorId ?? decision?.userId ?? decision?.UserId ?? decision?.actor?.id ?? ''
}

function decisionDateOf(decision) {
  return decision?.createdAt || decision?.CreatedAt || decision?.decidedAt || decision?.updatedAt || ''
}

/** Return the decisions this user made, paired with their request for the dashboard. */
export async function requestsDecidedByUser(userId) {
  if (!userId) return []
  const pageSize = 100
  const firstPage = await workflowApi.requests({ page: 1, pageSize })
  const requests = apiItems(firstPage)
  const totalCount = Number(firstPage?.totalCount || requests.length)
  const pageCount = Math.ceil(totalCount / pageSize)
  if (pageCount > 1) {
    const remainingPages = await Promise.all(Array.from({ length: pageCount - 1 }, (_, index) =>
      workflowApi.requests({ page: index + 2, pageSize }),
    ))
    remainingPages.forEach((page) => requests.push(...apiItems(page)))
  }

  const outcomes = await Promise.allSettled(requests.map(async (request) => {
    const id = request.id || request.requestId
    if (!id) return []
    const history = await workflowApi.approvalHistory(id)
    const steps = apiItems(history?.steps || history)
    return steps.flatMap((step) => apiItems(step.decisions).flatMap((decision) => {
      const kind = decisionKind(decision.action ?? decision.Action)
      if (!kind || String(actorIdOf(decision)).toLowerCase() !== String(userId).toLowerCase()) return []
      return [{
        ...request,
        id,
        decisionKind: kind,
        decisionAt: decisionDateOf(decision) || request.updatedAt || request.createdAt || '',
        decisionId: decision.id || `${id}-${kind}-${decisionDateOf(decision) || ''}`,
      }]
    }))
  }))

  return outcomes.flatMap((outcome) => outcome.status === 'fulfilled' ? outcome.value : [])
    .sort((a, b) => new Date(b.decisionAt || 0).getTime() - new Date(a.decisionAt || 0).getTime())
}

export function categoryOf(request) {
  const category = request?.category
  return typeof category === 'string' ? category : category?.name || category?.label || ''
}

export function requesterOf(request) {
  const requester = request?.requester || request?.requesterName || request?.createdBy
  if (typeof requester === 'string') return requester
  return requester?.fullName || requester?.name || requester?.email || ''
}

export function ageInDays(value, now = Date.now()) {
  if (!value) return 0
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? Math.max(0, Math.floor((now - timestamp) / 86400000)) : 0
}

export function waitingSince(request) {
  // The API timestamp belongs to the currently active approval stage. Using
  // request creation time would count earlier approvers' waiting time too.
  return request?.activatedAt || request?.ActivatedAt || request?.assignedAt || request?.createdAt || request?.submittedAt || request?.requestedAt || ''
}

export function waitingLabel(request, now = Date.now()) {
  const days = ageInDays(waitingSince(request), now)
  return days === 0 ? 'New today' : `Waiting ${days} ${days === 1 ? 'day' : 'days'}`
}

export function decisionTimeLabel(value, now = new Date()) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const formatDate = (input) => new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos', hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(input).replace(/\b(am|pm)\b/i, (suffix) => suffix.toUpperCase())
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', dateStyle: 'short' }).format(now)
  const sameDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', dateStyle: 'short' }).format(date) === today
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const isYesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', dateStyle: 'short' }).format(date) === new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', dateStyle: 'short' }).format(yesterday)
  if (sameDay) return `Today, ${formatDate(date)}`
  if (isYesterday) return `Yesterday, ${formatDate(date)}`
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' }).format(date)
}

export function requestIdOf(request) {
  return request?.requestId || request?.id || requestReference(request)
}

export function titleOf(request) {
  return requestTitle(request)
}
