import { describe, expect, it } from 'vitest'
import type { GameAction } from '../../engine/game/game'
import { play, setupWith, steps } from '../../engine/testUtils'
import { autoPopups, firstStep, isTurnDone } from './gamePopups'

const kinds = (...args: Parameters<typeof autoPopups>) => autoPopups(...args).map((p) => p.kind)
const walk: GameAction[] = [{ type: 'startMovement', points: 5 }, ...steps([1, 0])]

describe('popups that open by themselves', () => {
  it('starts the turn from the roll, then asks for the action', () => {
    const start = play(setupWith(), [])
    expect(kinds(start, null)).toEqual(['turn'])
    expect(firstStep(start)).toBe('roll')
    expect(firstStep(play(setupWith(), [...walk, { type: 'endMovement' }]))).toBe('act')
  })

  it('shows none while the hero walks', () => {
    expect(kinds(play(setupWith(), walk), null)).toEqual([])
  })

  it('puts the pieces to place before the rest of the turn', () => {
    expect(kinds(play(setupWith(), []), '0-1')).toEqual(['news', 'turn'])
  })

  it('puts a sprung trap before everything else and stops the turn', () => {
    const state = play(setupWith({ traps: [{ id: 't', type: 'spear', at: { x: 1, y: 0 } }] }, 2), [{ type: 'startMovement', points: 5 }, ...steps([1, 0])])
    expect(kinds(state, '2-1')).toEqual(['trap', 'news'])
  })

  it('shows none once the hero has moved and acted', () => {
    const state = play(setupWith(), [...walk, { type: 'endMovement' }, { type: 'searchTraps' }])
    expect(isTurnDone(state)).toBe(true)
    expect(kinds(state, null)).toEqual([])
  })

  it('opens again for each monster', () => {
    const monsters = [
      { id: 'a', type: 'orc', at: { x: 5, y: 0 } },
      { id: 'b', type: 'orc', at: { x: 6, y: 0 } },
    ]
    const first = play(setupWith({ monsters }), [{ type: 'endTurn' }])
    const second = play(setupWith({ monsters }), [{ type: 'endTurn' }, { type: 'resolveMonster', damage: 0 }])
    expect(kinds(first, null)).toEqual(['monster'])
    expect(autoPopups(second, null)[0].key).not.toBe(autoPopups(first, null)[0].key)
  })
})
