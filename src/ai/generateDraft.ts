import type { QuestBrief } from '../engine/quest/draftPrompt'
import { parseQuestDraft, type QuestDraft } from '../engine/quest/questDraft'
import { type DraftRequest, type DraftResponse, isProvider, type Provider, PROVIDERS } from './protocol'

/** The AI proxy (worker/), set at build time; without it the app offers only the copy-and-paste way. */
export const AI_PROXY_URL: string | undefined = import.meta.env.VITE_AI_PROXY_URL || undefined

/** Repairs asked of the service that wrote a draft before moving to the next one (decided with the user). */
export const REPAIRS = 2

/** What the caller does with a draft: compile and save it, or say why it does not compile. */
export type Accept<T> = (draft: QuestDraft) => Promise<{ readonly ok: true; readonly value: T } | { readonly ok: false; readonly errors: readonly string[] }>

export type GenerateResult<T> =
  | { readonly ok: true; readonly value: T; readonly provider: Provider }
  /**
   * `busy`: no service could write a draft that compiles (`errors`: those of the last draft);
   * `limit`: too many quests from this device for now; `offline`: the proxy could not be reached.
   */
  | { readonly ok: false; readonly reason: 'busy' | 'limit' | 'offline'; readonly retryAfter?: number; readonly errors: readonly string[] }

/** What is happening, for the players: the app says it in their language. */
export type GenerateStatus =
  | { readonly kind: 'writing' }
  | { readonly kind: 'fixing'; readonly provider: Provider; readonly repair: number; readonly of: number }
  | { readonly kind: 'another'; readonly provider: Provider }

export interface GenerateOptions<T> {
  readonly url: string
  readonly accept: Accept<T>
  readonly onStatus?: (status: GenerateStatus) => void
  readonly signal?: AbortSignal
  readonly fetch?: typeof fetch
}

/**
 * Asks the proxy for a draft and keeps going until one compiles: the errors go back to the same
 * service up to `REPAIRS` times, then the next service writes a new draft. Throws an AbortError
 * when `signal` is aborted.
 */
export async function generateQuestDraft<T>(brief: QuestBrief, options: GenerateOptions<T>): Promise<GenerateResult<T>> {
  const fetcher = options.fetch ?? fetch
  const status = options.onStatus ?? (() => {})
  const ask = async (body: DraftRequest): Promise<DraftResponse | 'offline'> => {
    try {
      const response = await fetcher(`${options.url.replace(/\/$/, '')}/draft`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: options.signal,
      })
      const answer: unknown = await response.json()
      return isResponse(answer) ? answer : 'offline'
    } catch (e) {
      if (options.signal?.aborted) throw e
      return 'offline'
    }
  }

  const exclude: Provider[] = []
  let ticket: string | undefined
  let errors: readonly string[] = []
  status({ kind: 'writing' })
  while (exclude.length < PROVIDERS.length) {
    const first = await ask(ticket === undefined ? { brief } : { brief, ticket, exclude })
    if (first === 'offline') return { ok: false, reason: 'offline', errors }
    if (!first.ok) return first.reason === 'limit' ? { ok: false, reason: 'limit', retryAfter: first.retryAfter, errors } : { ok: false, reason: 'busy', errors }
    ticket = first.ticket
    // The services that failed inside the proxy are not asked again for this quest.
    for (const p of first.failed) if (!exclude.includes(p)) exclude.push(p)
    const { provider } = first
    let { answer, signature } = first
    for (let repair = 0; ; repair++) {
      const parsed = parseQuestDraft(answer)
      const accepted = parsed.ok ? await options.accept(parsed.draft) : { ok: false as const, errors: [parsed.reason] }
      if (accepted.ok) return { ok: true, value: accepted.value, provider }
      errors = accepted.errors
      if (repair === REPAIRS) break
      status({ kind: 'fixing', provider, repair: repair + 1, of: REPAIRS })
      const fixed = await ask({ brief, ticket, repair: { provider, answer, signature, errors } })
      if (fixed === 'offline') return { ok: false, reason: 'offline', errors }
      if (!fixed.ok) {
        if (fixed.reason === 'limit') return { ok: false, reason: 'limit', retryAfter: fixed.retryAfter, errors }
        break
      }
      ;({ answer, signature } = fixed)
    }
    exclude.push(provider)
    if (exclude.length < PROVIDERS.length) status({ kind: 'another', provider })
  }
  return { ok: false, reason: 'busy', errors }
}

/** The proxy's answer, checked before use: anything else counts as no answer. */
function isResponse(v: unknown): v is DraftResponse {
  if (typeof v !== 'object' || v === null) return false
  const r = v as Record<string, unknown>
  if (r.ok === false) return typeof r.reason === 'string'
  return (
    r.ok === true &&
    isProvider(r.provider) &&
    typeof r.answer === 'string' &&
    typeof r.signature === 'string' &&
    typeof r.ticket === 'string' &&
    Array.isArray(r.failed) &&
    r.failed.every(isProvider)
  )
}
