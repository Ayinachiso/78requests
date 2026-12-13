import { useCallback, useEffect, useId, useRef, useState } from 'react'
import '../styles/action-dialog.css'

function ActionDialog({ request, onResolve }) {
  const titleId = useId()
  const descriptionId = useId()
  const inputId = useId()
  const validationId = useId()
  const sectionRef = useRef(null)
  const promptRef = useRef(null)
  const cancelRef = useRef(null)
  const [value, setValue] = useState('')
  const [validation, setValidation] = useState('')
  const isPrompt = request?.mode === 'prompt'

  useEffect(() => {
    if (!request) return undefined
    setValue(request.defaultValue || '')
    setValidation('')
    const previousOverflow = document.body.style.overflow
    const target = isPrompt ? promptRef.current : cancelRef.current
    window.setTimeout(() => target?.focus(), 0)
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onResolve(null)
        return
      }
      if (event.key === 'Tab') {
        const focusable = [...(sectionRef.current?.querySelectorAll('button:not(:disabled), textarea:not(:disabled), input:not(:disabled), select:not(:disabled), [href], [tabindex]:not([tabindex="-1"])') || [])]
        if (!focusable.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [request, isPrompt, onResolve])

  if (!request) return null

  function submit(event) {
    event.preventDefault()
    if (!isPrompt) {
      onResolve(true)
      return
    }
    const cleaned = value.trim()
    if (cleaned.length < (request.minLength || 3)) {
      setValidation(request.validationMessage || `Enter at least ${request.minLength || 3} characters.`)
      return
    }
    if (request.maxLength && cleaned.length > request.maxLength) {
      setValidation(`Keep the reason under ${request.maxLength} characters.`)
      return
    }
    onResolve(cleaned)
  }

  return <div className="action-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onResolve(null) }}>
    <section ref={sectionRef} className={`action-dialog${request.intent === 'danger' ? ' is-danger' : ''}`} role={request.intent === 'danger' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby={titleId} aria-describedby={request.message ? descriptionId : undefined}>
      <form onSubmit={submit}>
        <header className="action-dialog-heading">
          <div className="action-dialog-mark" aria-hidden="true">{request.intent === 'danger' ? '!' : '✦'}</div>
          <div className="action-dialog-copy">
            <h2 id={titleId}>{request.title}</h2>
            {request.message && <p id={descriptionId}>{request.message}</p>}
          </div>
          <button className="action-dialog-close" type="button" aria-label="Close dialog" onClick={() => onResolve(null)}>×</button>
        </header>
        {isPrompt && <label className="action-dialog-field" htmlFor={inputId}>
          <span>{request.label || 'Reason'}</span>
          <textarea id={inputId} ref={promptRef} value={value} onChange={(event) => { setValue(event.target.value); setValidation('') }} placeholder={request.placeholder || ''} maxLength={request.maxLength || 500} aria-invalid={Boolean(validation)} aria-describedby={validation ? validationId : undefined} rows={4} />
          {validation && <small id={validationId} role="alert">{validation}</small>}
        </label>}
        <footer className="action-dialog-actions">
          <button ref={cancelRef} type="button" className="action-dialog-secondary" onClick={() => onResolve(null)}>{request.cancelLabel || 'Cancel'}</button>
          <button type="submit" className="action-dialog-primary">{request.submitLabel || (isPrompt ? 'Continue' : 'Confirm')}</button>
        </footer>
      </form>
    </section>
  </div>
}

export function useActionDialog() {
  const [request, setRequest] = useState(null)
  const resolveRef = useRef(null)
  const restoreFocusRef = useRef(null)

  const openDialog = useCallback((nextRequest) => {
    return new Promise((resolve) => {
      restoreFocusRef.current = document.activeElement
      resolveRef.current = resolve
      setRequest(nextRequest)
    })
  }, [])

  const resolveDialog = useCallback((value) => {
    const resolve = resolveRef.current
    const restoreTarget = restoreFocusRef.current
    resolveRef.current = null
    restoreFocusRef.current = null
    setRequest(null)
    resolve?.(value)
    window.setTimeout(() => {
      if (restoreTarget?.isConnected && typeof restoreTarget.focus === 'function') restoreTarget.focus()
    }, 0)
  }, [])

  const confirm = useCallback((options) => {
    return openDialog({ mode: 'confirm', ...options })
  }, [openDialog])

  const prompt = useCallback((options) => {
    return openDialog({ mode: 'prompt', ...options })
  }, [openDialog])

  return { confirm, prompt, dialog: <ActionDialog request={request} onResolve={resolveDialog} /> }
}
