import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../../data/board'
import { DEFAULT_RULES, FURNITURE_TYPES } from '../../data/rules'
import { boardSummary, draftErrorsMessage, draftPrompt, STORY_VOICE } from './draftPrompt'
import { compileDraft, parseQuestDraft } from './questDraft'

const ctx = { board: STANDARD_BOARD, monsters: DEFAULT_RULES.monsters, traps: DEFAULT_RULES.traps, furniture: FURNITURE_TYPES }

describe('AI prompt', () => {
  it('board summary lists every room with the areas it touches, and the type ids', () => {
    const summary = boardSummary(ctx)
    expect(summary).toContain('K: 6×5, 30 squares; touches corridor')
    expect(summary).toContain('M: 2×3, 6 squares; touches L, N, P, corridor')
    for (const t of [...ctx.monsters, ...ctx.traps, ...ctx.furniture]) expect(summary).toContain(`  ${t.id} (`)
  })

  it('the prompt carries the board summary', () => {
    expect(draftPrompt(ctx)).toContain(boardSummary(ctx))
  })

  it('the prompt carries the voice of the story', () => {
    expect(draftPrompt(ctx)).toContain(STORY_VOICE)
  })

  it('the example draft in the prompt compiles on the standard board', () => {
    const prompt = draftPrompt(ctx)
    const example = prompt.slice(prompt.indexOf('{'), prompt.indexOf('\n}\n') + 2)
    const parsed = parseQuestDraft(example)
    if (!parsed.ok) throw new Error(parsed.reason)
    const result = compileDraft(parsed.draft, { ...ctx, id: 'example', seed: 1 })
    expect(result.ok ? [] : result.errors).toEqual([])
  })

  it('errors for the chat list every problem and ask for the whole draft again', () => {
    const message = draftErrorsMessage(['Room G cannot be reached from the start: add a door', 'Unknown monster "elf"'])
    expect(message).toContain('- Room G cannot be reached from the start: add a door\n- Unknown monster "elf"')
    expect(message).toContain('whole corrected JSON')
  })
})
