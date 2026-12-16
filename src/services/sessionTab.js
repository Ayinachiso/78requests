const storageKey = '78requests-session-tab'
let cachedTabId = ''

/** Stable for reloads in this tab, separate from other tabs in the same browser. */
export function getSessionTabId() {
  if (cachedTabId) return cachedTabId

  try {
    const stored = window.sessionStorage.getItem(storageKey)
    if (/^[a-f\d]{32}$/i.test(stored || '')) {
      cachedTabId = stored
      return cachedTabId
    }
  } catch {
    // Fall back to an in-memory ID if browser storage is unavailable.
  }

  const random = new Uint8Array(16)
  globalThis.crypto.getRandomValues(random)
  cachedTabId = [...random].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  try { window.sessionStorage.setItem(storageKey, cachedTabId) } catch { /* Current-tab session still works. */ }
  return cachedTabId
}
