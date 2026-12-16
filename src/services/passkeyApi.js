import { apiRequest } from './apiClient.js'

function requireWebAuthn() {
  if (!globalThis.PublicKeyCredential || !navigator.credentials) {
    throw new Error('Passkeys are not available in this browser. Try an up-to-date browser or contact your administrator.')
  }
  if (!PublicKeyCredential.parseRequestOptionsFromJSON || !PublicKeyCredential.parseCreationOptionsFromJSON || !PublicKeyCredential.prototype.toJSON) {
    throw new Error('Update your browser before setting up or using a passkey.')
  }
}

async function requestPasskeyCredential(operation) {
  try {
    return await operation()
  } catch (error) {
    if (error?.name === 'NotAllowedError') throw new Error('The passkey request was cancelled or timed out. Try again.')
    if (error?.name === 'InvalidStateError') throw new Error('This passkey is already set up on this device.')
    throw new Error('The passkey could not be used right now. Try again or choose another sign-in method.')
  }
}

export const passkeyApi = {
  list: () => apiRequest('/api/passkeys'),
  remove: (id) => apiRequest(`/api/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  async register(currentPassword, name) {
    requireWebAuthn()
    const started = await apiRequest('/api/passkeys/registration/options', { method: 'POST', body: { currentPassword } })
    const credential = await requestPasskeyCredential(() => navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(started.options) }))
    if (!credential) throw new Error('Passkey setup was cancelled.')
    return apiRequest('/api/passkeys/registration', { method: 'POST', body: { challengeId: started.challengeId, credential: credential.toJSON(), name } })
  },
  async confirm(action, targetId, settingKey) {
    requireWebAuthn()
    const started = await apiRequest('/api/passkeys/confirmation/options', { method: 'POST', body: { action, ...(settingKey ? { settingKey } : { targetId }) } })
    const credential = await requestPasskeyCredential(() => navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(started.options) }))
    if (!credential) throw new Error('Passkey confirmation was cancelled.')
    const finished = await apiRequest('/api/passkeys/confirmation', { method: 'POST', body: { challengeId: started.challengeId, credential: credential.toJSON() } })
    return finished.confirmation || finished.challengeId
  },
  async runProtectedAction(action, targetId, run, required = false, settingKey) {
    if (required) {
      const confirmation = await this.confirm(action, targetId, settingKey)
      return run(confirmation)
    }
    try { return await run() }
    catch (error) {
      if (error?.code !== 'PasskeyConfirmationRequired') throw error
      const confirmation = await this.confirm(action, targetId, settingKey)
      return run(confirmation)
    }
  },
}
