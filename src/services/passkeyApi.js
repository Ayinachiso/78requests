import { apiRequest } from './apiClient.js'

function requireWebAuthn() {
  if (!globalThis.PublicKeyCredential || !navigator.credentials) {
    throw new Error('This browser does not support passkeys. Use a current version of Chrome, Edge, Safari or Firefox.')
  }
  if (!PublicKeyCredential.parseRequestOptionsFromJSON || !PublicKeyCredential.parseCreationOptionsFromJSON || !PublicKeyCredential.prototype.toJSON) {
    throw new Error('This browser needs an update before it can use passkeys.')
  }
}

export const passkeyApi = {
  list: () => apiRequest('/api/passkeys'),
  remove: (id) => apiRequest(`/api/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  async register(currentPassword, name) {
    requireWebAuthn()
    const started = await apiRequest('/api/passkeys/registration/options', { method: 'POST', body: { currentPassword } })
    const credential = await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(started.options) })
    if (!credential) throw new Error('Passkey setup was cancelled.')
    return apiRequest('/api/passkeys/registration', { method: 'POST', body: { challengeId: started.challengeId, credential: credential.toJSON(), name } })
  },
  async confirm(action, targetId) {
    requireWebAuthn()
    const started = await apiRequest('/api/passkeys/confirmation/options', { method: 'POST', body: { action, targetId } })
    const credential = await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(started.options) })
    if (!credential) throw new Error('Passkey confirmation was cancelled.')
    const finished = await apiRequest('/api/passkeys/confirmation', { method: 'POST', body: { challengeId: started.challengeId, credential: credential.toJSON() } })
    return finished.confirmation || finished.challengeId
  },
  async runProtectedAction(action, targetId, run, required = false) {
    if (required) {
      const confirmation = await this.confirm(action, targetId)
      return run(confirmation)
    }
    try { return await run() }
    catch (error) {
      if (error?.code !== 'PasskeyConfirmationRequired') throw error
      const confirmation = await this.confirm(action, targetId)
      return run(confirmation)
    }
  },
}
