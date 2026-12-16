import { useEffect, useMemo, useState } from 'react'
import { useDialogAccessibility } from './useDialogAccessibility.js'
import '../styles/request-attachment-preview.css'

function fileKind(file) {
  const type = String(file?.contentType || '').toLowerCase()
  const name = String(file?.fileName || file?.name || '').toLowerCase()
  if (type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp)$/.test(name)) return 'image'
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  return 'other'
}

export default function RequestAttachmentPreview({ attachment, blob, onClose }) {
  const [url, setUrl] = useState('')
  const name = attachment?.fileName || attachment?.name || 'Request attachment'
  const kind = useMemo(() => fileKind(attachment), [attachment])
  const dialogRef = useDialogAccessibility({ onEscape: onClose })

  useEffect(() => {
    if (!blob) return undefined
    const inferredType = kind === 'pdf' ? 'application/pdf' : kind === 'image' ? attachment?.contentType || 'image/png' : blob.type
    const objectUrl = URL.createObjectURL(new Blob([blob], { type: inferredType }))
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [attachment, blob, kind])

  const download = () => {
    if (!url) return
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = name
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }

  return <div className="request-attachment-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={dialogRef} tabIndex={-1} className="request-attachment-preview" role="dialog" aria-modal="true" aria-labelledby="request-attachment-title">
      <header className="request-attachment-preview-header">
        <div><h2 id="request-attachment-title">{name}</h2><p>{attachment?.contentType || (kind === 'pdf' ? 'PDF document' : kind === 'image' ? 'Image' : 'Document')}</p></div>
        <div className="request-attachment-preview-actions"><button type="button" onClick={download}>Download</button><button type="button" className="request-attachment-preview-close" aria-label="Close preview" onClick={onClose}>×</button></div>
      </header>
      <div className="request-attachment-preview-body">
        {!url ? <p role="status">Loading preview…</p> : kind === 'image'
          ? <img src={url} alt={name} />
          : kind === 'pdf'
            ? <iframe title={`Preview of ${name}`} src={url} />
            : <div className="request-attachment-preview-unavailable"><span aria-hidden="true">▤</span><h3>Preview unavailable for this file</h3><p>This file type can’t be displayed directly in the browser. Download it to open it on your device.</p><button type="button" onClick={download}>Download document</button></div>}
      </div>
    </section>
  </div>
}
