import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { setupWith } from '../engine/testUtils'
import { canUndo, useGameStore } from './gameStore'

const store = () => useGameStore.getState()
const game = () => store().game!

describe('game store', () => {
  beforeEach(() => store().startGame(setupWith({ monsters: [{ id: 'm', type: 'ogre', at: { x: 2, y: 0 } }] })))

  const walk = () => {
    store().dispatch({ type: 'startMovement', points: 5 })
    store().dispatch({ type: 'step', to: { x: 1, y: 0 } })
  }

  it('undoes together the actions of one tap: an attack that ends the movement', () => {
    walk()
    expect(store().dispatch({ type: 'endMovement' }, { type: 'attack', monsterId: 'm', damage: 1 })).toBe(true)
    expect(game().log).toHaveLength(4)
    expect(canUndo(game())).toBe(true)
    store().undoLast()
    expect(game().log).toHaveLength(2)
    expect(game().state.movement).not.toBeNull()
    expect(game().state.monsters[0].body).toBe(3)
  })

  it('applies none of the actions of a tap when one is refused', () => {
    walk()
    expect(store().dispatch({ type: 'endMovement' }, { type: 'attack', monsterId: 'nobody', damage: 1 })).toBe(false)
    expect(game().state.movement).not.toBeNull()
    expect(game().log).toHaveLength(2)
    expect(game().lastError).not.toBeNull()
  })

  it('keeps the pieces to place until the players confirm them, whatever they do next', () => {
    expect(game().news.map((n) => n.at)).toEqual([0])
    walk()
    expect(game().news[0].at).toBe(0)
    store().dismissNews()
    expect(game().news).toEqual([])
  })

  it('drops the news of an undone action', () => {
    store().dismissNews()
    walk()
    store().dispatch({ type: 'endMovement' }, { type: 'attack', monsterId: 'm', damage: 3 })
    expect(game().news).toHaveLength(1)
    store().undoLast()
    expect(game().news).toEqual([])
  })
})
