import { initials, requestMoney, requestReference, requestTitle } from '../../services/requestPresentation.js'

export const financeStatuses = {
  toPay: ['Approved', 'AwaitingPayment'],
  waitingReceipt: ['AwaitingReconciliation'],
  toCheck: ['ReceiptSubmitted'],
  refunds: ['RefundDue'],
  paid: ['Paid', 'Reconciled', 'Closed', 'Completed'],
}

export function requesterName(row) {
  const person = row?.requester || row?.requestedBy
  if (typeof person === 'string') return person
  return person?.fullName || person?.name || person?.email || row?.requesterName || ''
}

export function categoryName(row) {
  return row?.category?.name || row?.category || ''
}

export function departmentName(row) {
  return row?.department?.name || row?.department || row?.requester?.department?.name || row?.requester?.department || ''
}

export function amountValue(row) {
  const value = Number(row?.totalAmount ?? row?.amount ?? 0)
  return Number.isFinite(value) ? value : 0
}

export function currencyOf(rows = []) {
  return rows.find((row) => row?.currency)?.currency || 'NGN'
}

export function formatMoney(value, currency = 'NGN') {
  const safeValue = Number.isFinite(Number(value)) ? Number(value) : 0
  try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(safeValue) }
  catch { return `${currency} ${safeValue.toLocaleString()}` }
}

export function financeStatusLabel(row) {
  const status = row?.status
  if (status === 'Approved' || status === 'AwaitingPayment') return 'Ready to pay'
  if (status === 'AwaitingReconciliation') return 'Waiting for receipt'
  if (status === 'ReceiptSubmitted') return 'Check receipt'
  if (status === 'RefundDue') return 'Refund due'
  if (financeStatuses.paid.includes(status)) return 'Paid'
  return String(status || 'Pending').replace(/([a-z])([A-Z])/g, '$1 $2')
}

export function financeTabFor(row, isPending = false) {
  if (isPending || financeStatuses.toPay.includes(row?.status)) return 'To pay'
  if (financeStatuses.waitingReceipt.includes(row?.status)) return 'Waiting for receipt'
  if (financeStatuses.toCheck.includes(row?.status)) return 'To check'
  if (financeStatuses.refunds.includes(row?.status)) return 'Refunds'
  if (financeStatuses.paid.includes(row?.status)) return 'Paid'
  return 'Other'
}

export function successfulPaymentRecords(rows = []) {
  return rows.flatMap((row) => (Array.isArray(row?.payments) ? row.payments : [])
    .filter((payment) => ['Successful', 'Completed', 'Paid'].includes(payment?.status))
    .map((payment) => ({ ...payment, request: row })))
}

export function isTodayInLagos(value) {
  if (!value) return false
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return false
  const parts = (dateValue) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(dateValue)
  return parts(date) === parts(new Date())
}

export function refundDueAmount(row) {
  const explicit = Number(row?.refundDueAmount ?? row?.amountDue ?? row?.refundAmount)
  if (Number.isFinite(explicit) && explicit > 0) return explicit
  const reported = Array.isArray(row?.refunds)
    ? row.refunds.filter((refund) => !['Confirmed', 'Paid', 'Completed'].includes(refund?.status)).reduce((sum, refund) => sum + Math.max(0, Number(refund?.amount) || 0), 0)
    : 0
  if (reported > 0) return reported
  const difference = Number(row?.reconciliation?.difference)
  return Number.isFinite(difference) ? Math.max(0, difference) : 0
}

export function paymentRows(pendingRows = [], allRows = []) {
  const pendingIds = new Set(pendingRows.map((row) => row.id || row.requestId).filter(Boolean))
  return [
    ...pendingRows.map((row) => ({ ...row, paymentTab: 'To pay', _isPendingPayment: true })),
    ...allRows.filter((row) => !pendingIds.has(row.id || row.requestId)).map((row) => ({ ...row, paymentTab: financeTabFor(row) })),
  ]
}

export function requestRowSearchText(row) {
  return [requestReference(row), requestTitle(row), requesterName(row), categoryName(row), departmentName(row)]
    .filter(Boolean).join(' ').toLocaleLowerCase()
}

export { initials, requestMoney, requestReference, requestTitle }
