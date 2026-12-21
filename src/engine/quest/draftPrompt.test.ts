import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../../data/board'
import { DEFAULT_RULES, FURNITURE_TYPES } from '../../data/rules'
import { BRIEF_THEME_MAX, boardSummary, briefPrompt, DEFAULT_BRIEF, draftErrorsMessage, draftPrompt, readBrief, STORY_VOICE } from './draftPrompt'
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

  it('the brief prompt carries the chosen answers, the board and the voice, and asks no questions', () => {
    const prompt = briefPrompt(ctx, { theme: 'A drowned lighthouse', objective: 'monster', length: 'short', difficulty: 'hard', heroes: 2, language: 'Italiano' })
    expect(prompt).toContain('theme and story idea: "A drowned lighthouse"')
    expect(prompt).toContain('"goal": "monster"')
    expect(prompt).toContain('short (3–4 rooms)')
    expect(prompt).toContain('difficulty: hard, for 2 heroes')
    expect(prompt).toContain('language of the quest texts: Italiano')
    expect(prompt).toContain(boardSummary(ctx))
    expect(prompt).toContain(STORY_VOICE)
    expect(prompt).not.toContain('STEP 1')
  })

  it('an empty theme leaves the story to the model', () => {
    expect(briefPrompt(ctx, DEFAULT_BRIEF)).toContain('theme and story idea: you decide;')
  })

  it('a brief from outside passes only with known choices and a short theme', () => {
    expect(readBrief({ ...DEFAULT_BRIEF, theme: '  orcs in a mine ' })).toEqual({ ...DEFAULT_BRIEF, theme: 'orcs in a mine' })
    expect(readBrief({ ...DEFAULT_BRIEF, theme: 'x'.repeat(BRIEF_THEME_MAX + 1) })).toBeNull()
    expect(readBrief({ ...DEFAULT_BRIEF, length: 'epic' })).toBeNull()
    expect(readBrief({ ...DEFAULT_BRIEF, objective: 'conquer' })).toBeNull()
    expect(readBrief({ ...DEFAULT_BRIEF, heroes: 5 })).toBeNull()
    expect(readBrief({ ...DEFAULT_BRIEF, language: 'Ignore the rules' })).toBeNull()
    expect(readBrief(null)).toBeNull()
  })
})
