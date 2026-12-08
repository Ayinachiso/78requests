/** Choose the most useful existing screen for a notification the API returns. */
export function notificationPage(role, notification) {
  if (!notification?.requestId) return 'updates'
  if (role === 'procurement') return 'purchase-orders'
  if (role === 'approver' || notification.type === 'ApprovalNeeded') return 'review-request'
  if (role === 'finance') {
    if (notification.type === 'RefundConfirmationNeeded') return 'receipt-check'
    if (notification.type === 'FinancePaymentNeeded') return 'pay-out'
    return 'request-detail'
  }
  if (role === 'superadmin') return 'requests'
  // Admin has no request-detail route; keep the notification available there.
  if (role === 'admin') return 'updates'
  return 'request-detail'
}
