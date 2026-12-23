import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { applyAction, attackOptions, createGame, type GameAction, monsterAt } from './game'
import type { QuestMonster } from '../quest/quest'
import { placeMonster } from '../quest/questEdit'
import { emptyQuest, play, setupWith, steps, TEST_BOARD } from '../testUtils'

const dragon = (x: number, y: number, tx: number, ty: number): QuestMonster => ({
  id: 'dragon',
  type: 'dragon',
  at: { x, y },
  tail: { x: tx, y: ty },
})

const endTurn: GameAction = { type: 'endTurn' }

describe('the dragon', () => {
  it('takes two squares: it is seen through its tail and heroes cannot stop on either', () => {
    const { state } = createGame(setupWith({ monsters: [dragon(5, 0, 6, 0)] }))
    expect(state.revealedMonsters.has('dragon')).toBe(true)
    expect(monsterAt(state, { x: 6, y: 0 })?.id).toBe('dragon')
  })

  it('is attacked from a square next to its tail', () => {
    const state = play(setupWith({ monsters: [dragon(2, 0, 3, 0)] }), [
      { type: 'startMovement', points: 4 },
      ...steps([0, 1], [1, 1], [2, 1], [3, 1]),
      { type: 'endMovement' },
    ])
    expect(attackOptions(state).map((o) => o.monsterId)).toEqual(['dragon'])
  })

  it('attacks a hero on a diagonal square around it without moving', () => {
    const state = play(setupWith({ monsters: [dragon(1, 1, 2, 1)] }), [endTurn])
    expect(state.monsterPlan).toMatchObject({ monsterId: 'dragon', to: { x: 1, y: 1 }, targetHeroId: 'h1' })
    expect(state.monsterPlan?.tailTo).toBeUndefined()
  })

  it('attacks with one combat die fewer when its tail is in a sprung pit, even without moving', () => {
    const setup = setupWith({ monsters: [dragon(1, 1, 2, 1)], traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 1 } }] })
    const { state } = createGame(setup)
    const planned = (s: typeof state) => {
      const result = applyAction(s, endTurn)
      if (!result.ok) throw new Error(english(result.reason))
      return result.state.monsterPlan!
    }
    const dice = planned(state).attackDice
    expect(planned({ ...state, sprungTraps: new Set(['pit']) })).toMatchObject({ targetHeroId: 'h1', attackDice: Math.max(1, dice - 1) })
  })

  it('flies over other figures like a snake, its tail taking the square its head left', () => {
    const monsters = [dragon(7, 0, 7, 1), { id: 'orc', type: 'orc', at: { x: 4, y: 0 } }]
    const state = play(setupWith({ monsters }), [endTurn])
    expect(state.monsterPlan).toMatchObject({ monsterId: 'dragon', to: { x: 1, y: 0 }, tailTo: { x: 2, y: 0 }, targetHeroId: 'h1' })
    const { state: after } = applyAction(state, { type: 'resolveMonster', damage: 0 }) as { state: typeof state }
    expect(after.monsters[0]).toMatchObject({ position: { x: 1, y: 0 }, tail: { x: 2, y: 0 } })
  })

  it('never ends its flight on a figure', () => {
    const monsters = [dragon(7, 0, 7, 1), { id: 'orc', type: 'orc', at: { x: 2, y: 0 } }]
    const state = play(setupWith({ monsters }), [endTurn])
    const plan = state.monsterPlan!
    expect([plan.to, plan.tailTo]).not.toContainEqual({ x: 2, y: 0 })
  })

  it('is placed in the editor on two free squares in a line, never across a wall', () => {
    expect(placeMonster(TEST_BOARD, emptyQuest(), 'dragon', { x: 1, y: 1 }, { x: 1, y: 2 }).ok).toBe(false)
    expect(placeMonster(TEST_BOARD, emptyQuest(), 'dragon', { x: 4, y: 1 }, { x: 4, y: 2 }).ok).toBe(true)
  })
})
