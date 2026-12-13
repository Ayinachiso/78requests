import Icon from '../../components/Icon.jsx'

/** Multi-select finance filters; an empty selection means show everything. */
export default function FinanceFilterMenu({ options, selected, onToggle, onClear, label = 'Filter' }) {
  return <details className="finance-filter-disclosure">
    <summary><Icon name="filter" size={17} />{label}{selected.size > 0 && <span className="finance-filter-count">{selected.size}</span>}</summary>
    <div className="finance-filter-options" role="group" aria-label={`${label} options`}>
      <div className="finance-filter-options-head"><b>Show</b><button type="button" onClick={onClear} disabled={selected.size === 0}>Clear all</button></div>
      {options.map((option) => <label key={option.value} className="finance-filter-option">
        <input type="checkbox" checked={selected.has(option.value)} onChange={() => onToggle(option.value)} />
        <span>{option.label}</span>
      </label>)}
    </div>
  </details>
}
