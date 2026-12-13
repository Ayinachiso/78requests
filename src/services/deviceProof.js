const databaseName = '78requests-device'
const keyStoreName = 'keys'

function openKeyDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(keyStoreName)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Could not open the browser device key store.'))
  })
}

async function getDeviceKeyPair() {
  if (!globalThis.crypto?.subtle || !globalThis.indexedDB) throw new Error('This browser cannot securely store a device key. Use a supported browser on a secure connection.')
  const db = await openKeyDatabase()
  const pair = await new Promise((resolve, reject) => {
    const request = db.transaction(keyStoreName).objectStore(keyStoreName).get('dpop')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  if (pair) { db.close(); return pair }
  const generated = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(keyStoreName, 'readwrite')
    transaction.objectStore(keyStoreName).put(generated, 'dpop')
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
  })
  db.close()
  return generated
}

function base64Url(bytes) {
  let binary = ''
  new Uint8Array(bytes).forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function encodeText(value) { return base64Url(new TextEncoder().encode(value)) }

export async function createDeviceProof(method, url) {
  try {
    const { privateKey, publicKey } = await getDeviceKeyPair()
    const { kty, crv, x, y } = await crypto.subtle.exportKey('jwk', publicKey)
    const header = encodeText(JSON.stringify({ typ: 'dpop+jwt', alg: 'ES256', jwk: { kty, crv, x, y } }))
    const payload = encodeText(JSON.stringify({ jti: crypto.randomUUID(), htm: method.toUpperCase(), htu: url, iat: Math.floor(Date.now() / 1000) }))
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, new TextEncoder().encode(`${header}.${payload}`))
    return `${header}.${payload}.${base64Url(signature)}`
  } catch {
    throw new Error('Secure sign-in could not be prepared on this device. Try again in an up-to-date browser.')
  }
}
