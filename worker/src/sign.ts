// HMAC signatures, so that a repair or a retry can only follow a real answer of the proxy: the proxy
// signs the ticket of each quest and every answer it gives, and checks them when they come back.

const encoder = new TextEncoder()

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

const toHex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^(?:[0-9a-f]{2})+$/.test(hex)) return null
  return new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)))
}

export async function sign(secret: string, text: string): Promise<string> {
  return toHex(await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(text)))
}

/** Constant-time check of a signature made by `sign`. */
export async function verify(secret: string, text: string, signature: string): Promise<boolean> {
  const bytes = fromHex(signature)
  return bytes !== null && crypto.subtle.verify('HMAC', await hmacKey(secret), bytes, encoder.encode(text))
}
