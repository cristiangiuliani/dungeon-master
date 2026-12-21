import type { Provider } from '../../src/ai/protocol'

// The AI services behind the proxy, called with plain fetch. Models are fixed here (decided with the
// user): when a free model is withdrawn, change it here and deploy the worker again.

export interface ChatMessage {
  readonly role: 'user' | 'assistant'
  readonly content: string
}

export interface ProviderKeys {
  readonly GEMINI_API_KEY?: string
  readonly GROQ_API_KEY?: string
  readonly OPENROUTER_API_KEY?: string
}

export type CallResult = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly status: number | 'timeout' | 'network' | 'empty' | 'no-key' }

/** Slow free models may think for a while before writing a whole quest. */
const TIMEOUT_MS = 90_000

export const MODELS: Record<Provider, string> = {
  // An alias that Google moves to its newest Flash model, so a retired version does not stop the proxy.
  gemini: 'gemini-flash-latest',
  groq: 'openai/gpt-oss-120b',
  // OpenRouter's router among the models that are free at the moment.
  openrouter: 'openrouter/free',
}

type Fetch = typeof fetch

async function post(fetcher: Fetch, url: string, headers: Record<string, string>, body: unknown): Promise<{ status: number; json: unknown } | CallResult> {
  let response: Response
  try {
    response = await fetcher(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    return { ok: false, status: e instanceof Error && e.name === 'TimeoutError' ? 'timeout' : 'network' }
  }
  if (!response.ok) return { ok: false, status: response.status }
  try {
    const json: unknown = await response.json()
    // A body that is not an object is no answer: the next service is asked.
    return typeof json === 'object' && json !== null ? { status: response.status, json } : { ok: false, status: 'empty' }
  } catch {
    return { ok: false, status: 'empty' }
  }
}

const text = (t: unknown): CallResult => (typeof t === 'string' && t.trim() !== '' ? { ok: true, text: t } : { ok: false, status: 'empty' })

async function gemini(fetcher: Fetch, key: string, messages: readonly ChatMessage[]): Promise<CallResult> {
  const r = await post(
    fetcher,
    `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:generateContent`,
    { 'x-goog-api-key': key },
    {
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { responseMimeType: 'application/json' },
    },
  )
  if ('ok' in r) return r
  const parts = (r.json as { candidates?: { content?: { parts?: { text?: unknown; thought?: boolean }[] } }[] }).candidates?.[0]?.content?.parts ?? []
  return text(parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join(''))
}

async function openAiCompatible(fetcher: Fetch, url: string, key: string, model: string, messages: readonly ChatMessage[], extra: Record<string, unknown>, headers: Record<string, string> = {}): Promise<CallResult> {
  const r = await post(fetcher, url, { authorization: `Bearer ${key}`, ...headers }, { model, messages, ...extra })
  if ('ok' in r) return r
  return text((r.json as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content)
}

export async function callProvider(provider: Provider, keys: ProviderKeys, messages: readonly ChatMessage[], fetcher: Fetch = fetch): Promise<CallResult> {
  try {
    return await call(provider, keys, messages, fetcher)
  } catch {
    // An answer in an unexpected shape: the next service is asked.
    return { ok: false, status: 'empty' }
  }
}

function call(provider: Provider, keys: ProviderKeys, messages: readonly ChatMessage[], fetcher: Fetch): Promise<CallResult> {
  switch (provider) {
    case 'gemini':
      return keys.GEMINI_API_KEY ? gemini(fetcher, keys.GEMINI_API_KEY, messages) : Promise.resolve({ ok: false, status: 'no-key' })
    case 'groq':
      return keys.GROQ_API_KEY
        ? openAiCompatible(fetcher, 'https://api.groq.com/openai/v1/chat/completions', keys.GROQ_API_KEY, MODELS.groq, messages, { response_format: { type: 'json_object' } })
        : Promise.resolve({ ok: false, status: 'no-key' })
    case 'openrouter':
      // Not every free model takes a JSON response format: the app reads JSON wrapped in text too.
      return keys.OPENROUTER_API_KEY
        ? openAiCompatible(fetcher, 'https://openrouter.ai/api/v1/chat/completions', keys.OPENROUTER_API_KEY, MODELS.openrouter, messages, {}, { 'X-Title': 'Quest Chronicler' })
        : Promise.resolve({ ok: false, status: 'no-key' })
  }
}
