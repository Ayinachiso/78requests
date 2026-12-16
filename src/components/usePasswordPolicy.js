import { useEffect, useState } from 'react'
import { getPasswordRules } from '../services/authApi.js'

const fallbackPolicy = {
  minLength: 12,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireDigit: true,
  requireSymbol: true,
}

function requirementsFor(policy) {
  const rules = [
    { label: `At least ${policy.minLength} characters`, test: (value) => value.length >= policy.minLength },
    { label: `No more than ${policy.maxLength} characters`, test: (value) => value.length > 0 && value.length <= policy.maxLength },
  ]
  if (policy.requireUppercase) rules.push({ label: 'An uppercase letter', test: (value) => /[A-Z]/.test(value) })
  if (policy.requireLowercase) rules.push({ label: 'A lowercase letter', test: (value) => /[a-z]/.test(value) })
  if (policy.requireDigit) rules.push({ label: 'A number', test: (value) => /\d/.test(value) })
  if (policy.requireSymbol) rules.push({ label: 'A symbol', test: (value) => /[^A-Za-z0-9\s]/.test(value) })
  return rules
}

export function usePasswordPolicy() {
  const [policy, setPolicy] = useState(fallbackPolicy)
  useEffect(() => {
    let active = true
    getPasswordRules().then((result) => {
      if (!active || !result) return
      const next = {
        minLength: Number(result.minLength) || fallbackPolicy.minLength,
        maxLength: Number(result.maxLength) || fallbackPolicy.maxLength,
        requireUppercase: result.requireUppercase ?? fallbackPolicy.requireUppercase,
        requireLowercase: result.requireLowercase ?? fallbackPolicy.requireLowercase,
        requireDigit: result.requireDigit ?? fallbackPolicy.requireDigit,
        requireSymbol: result.requireSymbol ?? fallbackPolicy.requireSymbol,
      }
      setPolicy(next)
    }).catch(() => { /* Keep the familiar fallback if the API is temporarily unavailable. */ })
    return () => { active = false }
  }, [])
  return { policy, rules: requirementsFor(policy) }
}
