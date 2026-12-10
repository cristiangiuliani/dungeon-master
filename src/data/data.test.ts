import { describe, expect, it } from 'vitest'
import { createGame } from '../engine/game'
import { validateQuest } from '../engine/questValidation'
import { STANDARD_BOARD } from './board'
import { DEFAULT_RULES, furnitureType, monsterType, trapType } from './rules'
import { DEFAULT_HEROES, SAMPLE_QUEST } from './sampleQuest'

describe('standard board', () => {
  it('is 26×19 with 22 rooms', () => {
    expect(STANDARD_BOARD.width).toBe(26)
    expect(STANDARD_BOARD.height).toBe(19)
    const rooms = [...STANDARD_BOARD.areas.values()].filter((a) => a.kind === 'room')
    expect(rooms).toHaveLength(22)
  })

  it('has the central 6×5 room on K8–P12', () => {
    const central = STANDARD_BOARD.areas.get('K')!
    expect(central.squares).toHaveLength(30)
    expect(central.squares).toContainEqual({ x: 10, y: 7 })
    expect(central.squares).toContainEqual({ x: 15, y: 11 })
  })
})

describe('sample quest', () => {
  it('is valid on the standard board', () => {
    expect(validateQuest(STANDARD_BOARD, SAMPLE_QUEST)).toEqual([])
  })

  it('only uses types defined in the rules pack', () => {
    expect(() => {
      SAMPLE_QUEST.monsters.forEach((m) => monsterType(m.type))
      SAMPLE_QUEST.traps.forEach((t) => trapType(t.type))
      SAMPLE_QUEST.furniture.forEach((f) => furnitureType(f.type))
      monsterType(SAMPLE_QUEST.wanderingMonster)
    }).not.toThrow()
  })

  it('starts with the heroes on the stairs and the nearby doors revealed', () => {
    const { state } = createGame({ board: STANDARD_BOARD, quest: SAMPLE_QUEST, heroes: DEFAULT_HEROES, rules: DEFAULT_RULES, seed: 1 })
    expect(state.revealedDoors.has('door-west')).toBe(true)
    expect(state.revealedDoors.has('door-east')).toBe(true)
    expect(state.revealedDoors.has('door-secret')).toBe(false)
    expect(state.revealedMonsters.size).toBe(0)
  })
})
