/** Choose the most useful existing screen for a notification the API returns. */
export function notificationPage(role, notification) {
  if (['SuperAdminHandoverOffered', 'SuperAdminHandoverAccepted', 'SuperAdminHandoverDeclined'].includes(notification?.type)) return 'handover'
  if (['TwoFactorReset', 'PasskeysReset', 'SuperAdminSecurityReset'].includes(notification?.type)) return 'account-security'
  if (notification?.type === 'FindingFlagged' && role === 'superadmin') return 'flagged'
  if (role === 'compliance') {
    if (notification?.type === 'RedFlagAlert') return 'compliance-red-flags'
    if (notification?.type === 'ComplianceReviewDue') return 'compliance-reviews'
    if (notification?.type === 'FindingReply') return 'compliance-findings'
    if (['PaymentHoldPlaced', 'PaymentHoldLifted'].includes(notification?.type)) return 'compliance-holds'
    if (notification?.type === 'SuperAdminActionAlert') return 'compliance'
  }
  if (role === 'finance' && ['PaymentHoldPlaced', 'PaymentHoldLifted'].includes(notification?.type)) return 'payments'
  if (!notification?.requestId) return role === 'superadmin' ? 'overview' : 'home'
  if (notification.type === 'ApprovalNeeded' || role === 'approver') return 'review-request'
  if (role === 'finance') {
    if (notification.type === 'RefundConfirmationNeeded') return 'receipt-check'
    if (notification.type === 'FinancePaymentNeeded') return 'pay-out'
    return 'request-detail'
  }
  if (role === 'superadmin') return 'requests'
  if (role === 'admin') return 'request-detail'
  return 'request-detail'
}
