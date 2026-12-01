export function requestTitle(request) { return request?.title || request?.referenceNo || 'Request' }
export function requestReference(request) { return request?.referenceNo || request?.id || '' }
export function requestStatus(request) {
  return String(request?.status || '').replace(/([a-z])([A-Z])/g, '$1 $2') || '—'
}
export function requestType(request) {
  return String(request?.requestType || '').replace(/([a-z])([A-Z])/g, '$1 $2') || '—'
}
export function requestMoney(request) {
  if (request?.amount == null && request?.totalAmount == null) return '-'
  const amount = Number(request.amount ?? request.totalAmount)
  if (!Number.isFinite(amount)) return ''
  const currency = request.currency || 'NGN'
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount) }
  catch { return `${currency} ${amount.toLocaleString()}` }
}
export function dateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}
export function initials(value = '') {
  return String(value).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}
