import Icon from '../../components/Icon.jsx'

export default function ApproverFilterMenu({ options, selected, onToggle, onClear }) {
  return <details className="approver-filter-menu">
    <summary><Icon name="filter" size={18} />Filter{selected.size > 0 && <span>{selected.size}</span>}</summary>
    <div className="approver-filter-options" role="group" aria-label="Request category filters">
      <div className="approver-filter-heading"><b>Category</b><button type="button" disabled={!selected.size} onClick={onClear}>Clear all</button></div>
      {options.map((option) => <label key={option.value}>
        <input type="checkbox" checked={selected.has(option.value)} onChange={() => onToggle(option.value)} />
        <span>{option.label}</span>
      </label>)}
      {!options.length && <p>No categories to filter.</p>}
    </div>
  </details>
}
