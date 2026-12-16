import { useEffect, useState } from 'react'
import FeedbackToast from './FeedbackToast.jsx'

/** Presents an inline error string as a dismissible, timed popup. */
export default function InlineErrorPopup({ message, onClose, duration = 8200 }) {
  const [visible, setVisible] = useState(Boolean(message))
  useEffect(() => { setVisible(Boolean(message)) }, [message])
  if (!message || !visible) return null
  return <FeedbackToast message={message} type="error" duration={duration} onClose={() => { setVisible(false); onClose?.() }} />
}
