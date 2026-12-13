import { apiRequest } from './apiClient.js'

function picturePath(url) {
  if (!url) return ''
  try {
    const parsed = new URL(url, window.location.origin)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return ''
  }
}

export const profilePictureApi = {
  rules: () => apiRequest('/api/profile/picture/rules'),
  getPicture: (url) => {
    const path = picturePath(url)
    if (!path) return Promise.reject(new Error('We could not load your profile picture.'))
    return apiRequest(path, { responseType: 'blob' })
  },
  upload: (file) => {
    const body = new FormData()
    body.append('file', file)
    return apiRequest('/api/profile/picture', { method: 'PUT', body })
  },
  remove: () => apiRequest('/api/profile/picture', { method: 'DELETE' }),
}
