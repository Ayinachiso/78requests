import Avatar from '../../components/Avatar.jsx'
import { categoryName, financeStatusLabel, requesterName, requestMoney, requestTitle } from './financeDashboardUtils.js'

export default function FinanceRequestRow({ item, onClick, statusLabel, context, className = '' }) {
  const person = requesterName(item)
  const category = categoryName(item)
  const amount = requestMoney(item)
  const held = Boolean(item?.onHold)
  const originalReference = item?.topUpFor?.referenceNo || item?.originalRequestReference || item?.topUpOfReference || item?.parentRequest?.referenceNo || item?.originalRequest?.referenceNo || ''
  const isTopUp = Boolean(originalReference || item?.isTopUp || /top[ -]?up/i.test(`${item?.requestType || ''} ${item?.type || ''} ${item?.title || ''}`))
  const rowContext = originalReference ? `Top-up for ${originalReference}` : context
  const status = held ? 'On hold' : statusLabel || financeStatusLabel(item)
  return <button type="button" onClick={() => onClick?.(item)} disabled={held} title={held ? 'Compliance has placed this request on hold. Finance actions are unavailable until it is lifted.' : undefined} className={`finance-dashboard-row ${held ? 'is-on-hold' : ''} ${className}`.trim()}>
    <span className="finance-dashboard-avatar"><Avatar name={person} size={42} color="var(--mint-soft)" /></span>
    <span className="finance-dashboard-row-copy">
      <b>{requestTitle(item)}</b>
      <span className="finance-dashboard-row-meta"><i className={isTopUp ? 'is-top-up' : ''}>{isTopUp ? 'Top-up' : 'Procurement'}</i>{person && <span>{person}</span>}{category && <span>{category}</span>}{rowContext && <span>{rowContext}</span>}{amount && amount !== '-' && <strong>{amount}</strong>}</span>
    </span>
    <span className={`finance-dashboard-row-status-badge ${['Check receipt', 'Refund due', 'Returned', 'On hold'].includes(status) ? 'is-attention' : ['Paid', 'Approved'].includes(status) ? 'is-success' : ''}`}><i aria-hidden="true" />{status}</span>
    <span className="finance-dashboard-row-arrow" aria-hidden="true">{held ? '•' : '→'}</span>
  </button>
}
