import { useEffect, useRef, useState } from 'react'
import '../styles/feedback-toast.css'

const defaultDuration = { success: 4600, info: 5200, warning: 6800, error: 8200, loading: 0 }
const recentMessages = new Map()
const dedupeWindowMs = 1800

function isPermissionDeniedMessage(value) {
  return /(?:\b403\b|forbidden|not authorized|not authorised|permission\s+(?:denied|to|for)|(?:don't|do not|doesn't|does not)\s+have\s+(?:the\s+)?permission|access\s+denied)/i.test(String(value || ''))
}

/** A short-lived, dismissible announcement for completed actions and page feedback. */
export default function FeedbackToast({ message, type = 'info', duration, onClose, actionLabel, onAction, className = '' }) {
  const suppress = isPermissionDeniedMessage(message)
  const [visible, setVisible] = useState(Boolean(message))
  const onCloseRef = useRef(onClose)
  const duplicateRef = useRef(false)
  const timeout = duration ?? defaultDuration[type] ?? defaultDuration.info

  useEffect(() => { onCloseRef.current = onClose }, [onClose])
  useEffect(() => {
    if (suppress) {
      setVisible(false)
      onCloseRef.current?.()
      return undefined
    }
    if (type === 'loading') {
      setVisible(false)
      return undefined
    }
    const normalizedMessage = String(message || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
    const key = `${type}:${normalizedMessage}`
    const now = Date.now()
    for (const [recentKey, timestamp] of recentMessages) {
      if (now - timestamp > dedupeWindowMs) recentMessages.delete(recentKey)
    }
    duplicateRef.current = Boolean(normalizedMessage && now - (recentMessages.get(key) || 0) < dedupeWindowMs)
    if (normalizedMessage && !duplicateRef.current) recentMessages.set(key, now)
    setVisible(Boolean(message) && !duplicateRef.current)
    if (duplicateRef.current) {
      onCloseRef.current?.()
      return undefined
    }
    if (!message || !timeout) return undefined
    const timer = window.setTimeout(() => {
      setVisible(false)
      onCloseRef.current?.()
    }, timeout)
    return () => window.clearTimeout(timer)
  }, [message, timeout, suppress, type])

  if (!message || suppress || type === 'loading' || !visible) return null
  const role = type === 'error' ? 'alert' : 'status'
  const icon = { success: '✓', info: 'i', warning: '!', error: '×', loading: '◌' }[type] || 'i'

  return <div className={`feedback-toast is-${type} ${className}`} role={role} aria-live={type === 'error' ? 'assertive' : 'polite'}>
    <span className="feedback-toast-icon" aria-hidden="true">{icon}</span>
    <span className="feedback-toast-message">{message}{actionLabel && onAction && <button className="feedback-toast-action" type="button" onClick={() => { onAction(); setVisible(false); onClose?.() }}>{actionLabel}</button>}</span>
    <button className="feedback-toast-close" type="button" aria-label="Dismiss message" title="Dismiss" onClick={() => { setVisible(false); onCloseRef.current?.() }}>×</button>
  </div>
}
