import { useCallback, useEffect, useState } from 'react'
import { isApiConfigured } from './apiClient.js'

/** Load API-backed screen data without substituting local fixtures when the API is empty/offline. */
export function useApiResource(loader, dependencies = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(isApiConfigured())
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((value) => value + 1), [])

  useEffect(() => {
    if (!isApiConfigured()) {
      setData(null)
      setLoading(false)
      return undefined
    }
    let active = true
    setLoading(true)
    loader()
      .then((result) => { if (active) { setData(result); setError('') } })
      .catch((requestError) => { if (active) { setData(null); setError(requestError?.message || 'Could not load information from the API.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
    // Callers supply stable loader dependencies explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, version])

  return { data, loading, error, reload, setData }
}

export function apiItems(result) {
  if (Array.isArray(result)) return result
  if (Array.isArray(result?.items)) return result.items
  return []
}
