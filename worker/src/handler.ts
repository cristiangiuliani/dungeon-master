import { STANDARD_BOARD } from '../../src/data/board'
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_TYPES } from '../../src/data/rules'
import { briefPrompt, draftErrorsMessage, type QuestBrief, readBrief } from '../../src/engine/quest/draftPrompt'
import { type DraftResponse, isProvider, type Provider, PROVIDERS, REPAIR_ANSWER_MAX, REPAIR_ERROR_LENGTH_MAX, REPAIR_ERRORS_MAX } from '../../src/ai/protocol'
import { callProvider, type ChatMessage, type ProviderKeys } from './providers'
import { sign, verify } from './sign'

/** The part of a Workers KV namespace the proxy uses. */
export interface Counters {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>
}

/** A Workers rate limiting binding: a hard limit on bursts, which the KV counters cannot stop. */
export interface Burst {
  limit(options: { key: string }): Promise<{ success: boolean }>
}

export interface Env extends ProviderKeys {
  /** Origins allowed to call the proxy, separated by commas (the app's site; localhost in `.dev.vars`). */
  readonly ALLOWED_ORIGINS: string
  /** Secret that signs the tickets and the answers. */
  readonly TOKEN_KEY?: string
  readonly LIMITS: Counters
  readonly BURST?: Burst
}

export interface Deps {
  readonly fetch?: typeof fetch
  readonly now?: () => number
}

// Limits per IP and per hour (decided with the user): 5 new quests; every call, repairs and other
// services included, counts toward the total, so a quest takes at most a few calls.
export const NEW_QUESTS_PER_HOUR = 5
export const CALLS_PER_HOUR = 20
/** How long the repairs and retries of a quest may go on after its first request. */
export const TICKET_MS = 15 * 60_000
const BODY_MAX = 64_000
const HOUR_MS = 3_600_000

const PROMPT_CONTEXT = { board: STANDARD_BOARD, monsters: MONSTER_TYPES, traps: TRAP_TYPES, furniture: FURNITURE_TYPES }

const json = (body: DraftResponse, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } })

const refused = (status: number, headers: Record<string, string>) => json({ ok: false, reason: 'refused' }, status, headers)

// What is signed: the ticket binds a time to the brief; an answer is bound to its ticket and service.
const ticketText = (issued: number, brief: QuestBrief) => `ticket:${issued}:${JSON.stringify(brief)}`
const answerText = (ticket: string, provider: Provider, answer: string) => `answer:${ticket}:${provider}:${answer}`

async function newTicket(key: string, brief: QuestBrief, now: number): Promise<string> {
  return `${now}.${await sign(key, ticketText(now, brief))}`
}

async function validTicket(key: string, ticket: unknown, brief: QuestBrief, now: number): Promise<boolean> {
  if (typeof ticket !== 'string') return false
  const [issued, signature] = ticket.split('.')
  const time = Number(issued)
  return Number.isSafeInteger(time) && now - time >= 0 && now - time <= TICKET_MS && verify(key, ticketText(time, brief), signature ?? '')
}

interface Parsed {
  readonly brief: QuestBrief
  readonly messages: ChatMessage[]
  readonly providers: readonly Provider[]
  /** The ticket of the quest, when the request follows an earlier answer. */
  readonly ticket: string | null
}

/**
 * Reads the request: only a valid brief passes; a request with a ticket or a repair must carry a
 * ticket and an answer signed by the proxy, so the only free text that reaches a model is the
 * quoted theme and the short compiler errors of a repair.
 */
async function parseBody(body: unknown, key: string, now: number): Promise<Parsed | null> {
  if (typeof body !== 'object' || body === null) return null
  const r = body as Record<string, unknown>
  const brief = readBrief(r.brief)
  if (!brief) return null
  const prompt: ChatMessage = { role: 'user', content: briefPrompt(PROMPT_CONTEXT, brief) }
  const followUp = r.ticket !== undefined || r.repair !== undefined || r.exclude !== undefined
  if (!followUp) return { brief, messages: [prompt], providers: PROVIDERS, ticket: null }
  if (!(await validTicket(key, r.ticket, brief, now))) return null
  const ticket = r.ticket as string
  if (r.repair !== undefined) {
    const repair = r.repair as Record<string, unknown> | null
    if (typeof repair !== 'object' || repair === null || !isProvider(repair.provider) || typeof repair.answer !== 'string') return null
    if (repair.answer.length > REPAIR_ANSWER_MAX || typeof repair.signature !== 'string' || !Array.isArray(repair.errors)) return null
    if (!(await verify(key, answerText(ticket, repair.provider, repair.answer), repair.signature))) return null
    const errors = repair.errors.filter((e): e is string => typeof e === 'string').slice(0, REPAIR_ERRORS_MAX).map((e) => e.slice(0, REPAIR_ERROR_LENGTH_MAX))
    return {
      brief,
      messages: [prompt, { role: 'assistant', content: repair.answer }, { role: 'user', content: draftErrorsMessage(errors) }],
      providers: [repair.provider],
      ticket,
    }
  }
  const exclude = Array.isArray(r.exclude) ? r.exclude.filter(isProvider) : []
  return { brief, messages: [prompt], providers: PROVIDERS.filter((p) => !exclude.includes(p)), ticket }
}

/** The key of the limits: an IPv6 device usually owns a whole /64, so it counts as one. */
export function clientKey(ip: string): string {
  if (!ip.includes(':')) return ip
  const [head, tail = ''] = ip.split('::')
  const left = head === '' ? [] : head.split(':')
  const right = tail === '' ? [] : tail.split(':')
  const groups = ip.includes('::') ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left
  return `${groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':')}::/64`
}

/** Counts the call; false when this client is over a limit this hour. */
async function count(limits: Counters, client: string, newQuest: boolean, now: number): Promise<{ ok: boolean; retryAfter: number }> {
  const hour = Math.floor(now / HOUR_MS)
  const retryAfter = Math.ceil(((hour + 1) * HOUR_MS - now) / 1000)
  const key = `${client}:${hour}`
  try {
    const stored = JSON.parse((await limits.get(key)) ?? '{"quests":0,"calls":0}') as { quests: number; calls: number }
    if (stored.calls >= CALLS_PER_HOUR || (newQuest && stored.quests >= NEW_QUESTS_PER_HOUR)) return { ok: false, retryAfter }
    // KV is not atomic: calls at the same moment may all pass; the burst limit covers that.
    await limits.put(key, JSON.stringify({ quests: stored.quests + (newQuest ? 1 : 0), calls: stored.calls + 1 }), { expirationTtl: Math.max(60, retryAfter) })
  } catch (e) {
    // KV over its daily writes or down: the burst limit still holds, so the proxy keeps working.
    console.log(`limits: ${e instanceof Error ? e.message : 'error'}`)
  }
  return { ok: true, retryAfter }
}

export async function handle(request: Request, env: Env, deps: Deps = {}): Promise<Response> {
  const origin = request.headers.get('origin') ?? ''
  const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  if (!allowed.includes(origin)) return new Response('Forbidden', { status: 403 })
  const cors = { 'access-control-allow-origin': origin, vary: 'Origin' }

  const url = new URL(request.url)
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } })
  }
  if (request.method !== 'POST' || url.pathname !== '/draft') return new Response('Not found', { status: 404, headers: cors })
  if (!env.TOKEN_KEY) {
    console.log('TOKEN_KEY is not set')
    return json({ ok: false, reason: 'busy' }, 503, cors)
  }

  if (Number(request.headers.get('content-length') ?? 0) > BODY_MAX) return refused(413, cors)
  const raw = await request.text()
  if (raw.length > BODY_MAX) return refused(413, cors)
  const now = (deps.now ?? Date.now)()
  let parsed: Parsed | null
  try {
    parsed = await parseBody(JSON.parse(raw), env.TOKEN_KEY, now)
  } catch {
    parsed = null
  }
  if (!parsed) return refused(400, cors)

  const client = clientKey(request.headers.get('cf-connecting-ip') ?? 'unknown')
  const limited = (retryAfter: number) => json({ ok: false, reason: 'limit', retryAfter }, 429, { ...cors, 'retry-after': String(retryAfter) })
  if (env.BURST && !(await env.BURST.limit({ key: client })).success) return limited(60)
  const counted = await count(env.LIMITS, client, parsed.ticket === null, now)
  if (!counted.ok) return limited(counted.retryAfter)

  const ticket = parsed.ticket ?? (await newTicket(env.TOKEN_KEY, parsed.brief, now))
  // Failover: any failure of a service (its limits, an error, a timeout, an empty answer) moves to the next.
  const failed: Provider[] = []
  for (const provider of parsed.providers) {
    const result = await callProvider(provider, env, parsed.messages, deps.fetch)
    console.log(`${provider}: ${result.ok ? 'ok' : String(result.status)}`)
    if (result.ok) {
      const signature = await sign(env.TOKEN_KEY, answerText(ticket, provider, result.text))
      return json({ ok: true, provider, answer: result.text, signature, ticket, failed }, 200, cors)
    }
    failed.push(provider)
  }
  return json({ ok: false, reason: 'busy' }, 503, cors)
}
