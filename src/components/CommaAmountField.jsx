import { useState } from 'react'
import { Field } from './ProcurementUI.jsx'

export function cleanAmount(value) {
  const normalized = String(value ?? '').replace(/,/g, '').replace(/[^\d.]/g, '')
  const decimalAt = normalized.indexOf('.')
  if (decimalAt < 0) return normalized
  return `${normalized.slice(0, decimalAt + 1)}${normalized.slice(decimalAt + 1).replace(/\./g, '').slice(0, 2)}`
}

export function formatAmount(value) {
  const normalized = cleanAmount(value)
  if (!normalized || normalized === '.') return normalized
  const [whole, fraction] = normalized.split('.')
  const grouped = (whole || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fraction === undefined ? grouped : `${grouped}.${fraction}`
}

export default function CommaAmountField({ value, onChange, onFocus, onBlur, ...props }) {
  const [focused, setFocused] = useState(false)
  return <Field
    {...props}
    type="text"
    inputMode="decimal"
    value={focused ? String(value ?? '') : formatAmount(value)}
    onFocus={(event) => { setFocused(true); onFocus?.(event) }}
    onBlur={(event) => { setFocused(false); onBlur?.(event) }}
    onChange={(event) => onChange?.({ target: { value: cleanAmount(event.target.value) } })}
  />
}
