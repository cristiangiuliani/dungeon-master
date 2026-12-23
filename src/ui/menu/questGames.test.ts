import { describe, expect, it } from 'vitest'
import { createSavedGame } from '../../db/games'
import type { Phase } from '../../engine/game/game'
import { emptyQuest, setupWith } from '../../engine/testUtils'
import { en } from '../../i18n/en'
import { endedText, QUEST_FILTERS, questDescription, questGames } from './questGames'

const game = (id: string, questId: string, phase: Phase) => ({
  ...createSavedGame(id, setupWith({ id: questId }), 1),
  summary: { round: 3, phase },
})
const quest = emptyQuest({ id: 'q' })
const filtersOf = (...phases: Phase[]) => {
  const row = questGames(quest, phases.map((p, i) => game(`g${i}`, 'q', p)))
  return QUEST_FILTERS.filter((f) => f.has(row)).map((f) => f.id)
}

describe('saved games of a quest', () => {
  it('only the games of that quest count', () => {
    const row = questGames(quest, [game('a', 'q', 'heroes'), game('b', 'other', 'heroes'), game('c', 'q', 'victory')])
    expect(row.inProgress.map((g) => g.id)).toEqual(['a'])
    expect(row.ended.map((g) => g.id)).toEqual(['c'])
  })

  it('a quest is found under every filter that fits its games', () => {
    expect(filtersOf()).toEqual(['all', 'never'])
    expect(filtersOf('monsters')).toEqual(['all', 'progress'])
    expect(filtersOf('unfinished')).toEqual(['all', 'finished'])
    expect(filtersOf('heroes', 'defeat')).toEqual(['all', 'progress', 'finished'])
  })

  it('counts how the games ended', () => {
    expect(endedText(en, [])).toBeNull()
    expect(endedText(en, [game('a', 'q', 'defeat'), game('b', 'q', 'victory'), game('c', 'q', 'victory')])).toBe('Won 2 times · Lost 1 time')
  })
})

describe('short description', () => {
  it('a quest without one shows its introduction', () => {
    expect(questDescription({ ...quest, description: 'Short.', intro: 'Long.' })).toBe('Short.')
    expect(questDescription({ ...quest, description: ' ', intro: 'Long.' })).toBe('Long.')
    expect(questDescription(quest)).toBe('')
  })
})
