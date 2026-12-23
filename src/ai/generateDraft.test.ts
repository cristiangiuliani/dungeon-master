import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_BRIEF } from '../engine/quest/draftPrompt'
import { QUEST_DRAFT_FORMAT, QUEST_DRAFT_VERSION } from '../engine/quest/questDraft'
import { type Accept, generateQuestDraft, type GenerateStatus } from './generateDraft'
import type { DraftRequest, DraftResponse, Provider } from './protocol'

/** A draft the parser reads; its title says whether the fake compiler accepts it. */
const draft = (title: string) =>
  JSON.stringify({
    format: QUEST_DRAFT_FORMAT,
    version: QUEST_DRAFT_VERSION,
    draft: { title, start: 'corridor', wanderingMonster: 'orc', objective: { text: 'Win', goal: 'other' }, rooms: [], doors: [] },
  })

/** An answer of the proxy, signed with a fake signature made from the answer. */
const answer = (provider: Provider, text: string, failed: Provider[] = []): DraftResponse => ({
  ok: true,
  provider,
  answer: text,
  signature: `sig ${text.length}`,
  ticket: 'ticket-1',
  failed,
})

const accept: Accept<string> = async (d) => (d.title.startsWith('good') ? { ok: true, value: d.title } : { ok: false, errors: [`bad: ${d.title}`] })

/** A fake proxy that gives the answers in order and records what the app asked. */
function proxy(answers: (DraftResponse | 'offline' | null)[]) {
  const requests: DraftRequest[] = []
  const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    requests.push(JSON.parse(String(init?.body)))
    const next = answers.shift()
    if (next === undefined) throw new Error('unexpected request')
    if (next === 'offline') throw new TypeError('Failed to fetch')
    return Response.json(next)
  }) as unknown as typeof fetch
  return { fetcher, requests }
}

const run = (fetcher: typeof fetch, onStatus?: (s: GenerateStatus) => void, signal?: AbortSignal) =>
  generateQuestDraft(DEFAULT_BRIEF, { url: 'https://proxy.example/', accept, fetch: fetcher, onStatus, signal })

describe('generating a quest through the AI proxy', () => {
  it('a draft that compiles at once is saved', async () => {
    const { fetcher, requests } = proxy([answer('gemini', draft('good one'))])
    expect(await run(fetcher)).toEqual({ ok: true, value: 'good one', provider: 'gemini' })
    expect(requests).toEqual([{ brief: DEFAULT_BRIEF }])
  })

  it('the errors go back to the same service with its signed answer and the ticket', async () => {
    const statuses: GenerateStatus[] = []
    const broken = draft('broken')
    const { fetcher, requests } = proxy([answer('groq', broken), answer('groq', draft('good fixed'))])
    expect(await run(fetcher, (s) => statuses.push(s))).toMatchObject({ ok: true, value: 'good fixed', provider: 'groq' })
    expect(requests[1]).toEqual({ brief: DEFAULT_BRIEF, ticket: 'ticket-1', repair: { provider: 'groq', answer: broken, signature: `sig ${broken.length}`, errors: ['bad: broken'] } })
    expect(statuses).toContainEqual({ kind: 'fixing', provider: 'groq', repair: 1, of: 2 })
  })

  it('after two failed repairs the next service writes a new draft', async () => {
    const { fetcher, requests } = proxy([
      answer('gemini', draft('broken 1')),
      answer('gemini', draft('broken 2')),
      answer('gemini', 'not json at all'),
      answer('groq', draft('good at last')),
    ])
    expect(await run(fetcher)).toMatchObject({ ok: true, provider: 'groq' })
    expect(requests[3]).toEqual({ brief: DEFAULT_BRIEF, ticket: 'ticket-1', exclude: ['gemini'] })
  })

  it('services that failed inside the proxy are not asked again', async () => {
    const bad = (p: Provider) => answer(p, draft(`broken ${p}`), ['gemini'])
    const { fetcher, requests } = proxy([bad('groq'), bad('groq'), bad('groq'), answer('openrouter', draft('good'))])
    expect(await run(fetcher)).toMatchObject({ ok: true, provider: 'openrouter' })
    expect(requests[3].exclude).toEqual(['gemini', 'groq'])
  })

  it('a service that hits its limit while repairing gives way to the next', async () => {
    const { fetcher, requests } = proxy([answer('gemini', draft('broken')), { ok: false, reason: 'busy' }, answer('openrouter', draft('good'))])
    expect(await run(fetcher)).toMatchObject({ ok: true, provider: 'openrouter' })
    expect(requests[2].exclude).toEqual(['gemini'])
  })

  it('when every service fails, the last errors are kept', async () => {
    const bad = (p: Provider) => answer(p, draft(`broken ${p}`))
    const { fetcher } = proxy([bad('gemini'), bad('gemini'), bad('gemini'), bad('groq'), bad('groq'), bad('groq'), bad('openrouter'), bad('openrouter'), bad('openrouter')])
    expect(await run(fetcher)).toEqual({ ok: false, reason: 'busy', errors: ['bad: broken openrouter'] })
  })

  it('no service available, too many quests, no network or a strange answer: says which', async () => {
    expect(await run(proxy([{ ok: false, reason: 'busy' }]).fetcher)).toEqual({ ok: false, reason: 'busy', errors: [] })
    expect(await run(proxy([{ ok: false, reason: 'limit', retryAfter: 1200 }]).fetcher)).toEqual({ ok: false, reason: 'limit', retryAfter: 1200, errors: [] })
    expect(await run(proxy(['offline']).fetcher)).toEqual({ ok: false, reason: 'offline', errors: [] })
    expect(await run(proxy([null]).fetcher)).toEqual({ ok: false, reason: 'offline', errors: [] })
  })

  it('cancelling stops the request', async () => {
    const controller = new AbortController()
    const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      controller.abort()
      throw init?.signal?.reason
    }) as unknown as typeof fetch
    await expect(run(fetcher, undefined, controller.signal)).rejects.toThrow()
  })
})
