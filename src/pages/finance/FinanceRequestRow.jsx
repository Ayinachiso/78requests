import Avatar from '../../components/Avatar.jsx'
import { categoryName, financeStatusLabel, requesterName, requestMoney, requestTitle } from './financeDashboardUtils.js'

export default function FinanceRequestRow({ item, onClick, statusLabel, context, className = '' }) {
  const person = requesterName(item)
  const category = categoryName(item)
  const amount = requestMoney(item)
  const status = statusLabel || financeStatusLabel(item)
  return <button type="button" onClick={() => onClick?.(item)} className={`finance-dashboard-row ${className}`.trim()}>
    <span className="finance-dashboard-avatar"><Avatar name={person} size={42} color="var(--mint-soft)" /></span>
    <span className="finance-dashboard-row-copy">
      <b>{requestTitle(item)}</b>
      <span className="finance-dashboard-row-meta"><i>Procurement</i>{person && <span>{person}</span>}{category && <span>{category}</span>}{amount && amount !== '-' && <strong>{amount}</strong>}</span>
    </span>
    <span className={`finance-dashboard-row-status-badge ${['Check receipt', 'Refund due', 'Returned'].includes(status) ? 'is-attention' : ['Paid', 'Approved'].includes(status) ? 'is-success' : ''}`}><i aria-hidden="true" />{status}</span>
    <span className="finance-dashboard-row-arrow" aria-hidden="true">→</span>
  </button>
}
