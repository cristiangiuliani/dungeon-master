import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../data/board'
import type { Coord } from './coords'
import type { Quest } from './quest'
import {
  addTreasure,
  copyQuest,
  type EditResult,
  eraseAt,
  moveStairs,
  newQuest,
  placeFurniture,
  placeMonster,
  placeRubble,
  placeTrap,
  toggleDoor,
} from './questEdit'
import { validateQuest } from './questValidation'

const board = STANDARD_BOARD
const at = (x: number, y: number): Coord => ({ x, y })
const ok = (result: EditResult): Quest => {
  if (!result.ok) throw new Error(result.reason)
  return result.quest
}
const blank = () => newQuest('q1', 'Test quest', 'orc')

describe('quest editor', () => {
  it('a new quest is playable, with the stairs in the central room', () => {
    expect(validateQuest(board, blank())).toEqual([])
    expect(board.areaIds[8][12]).toBe('K')
  })

  it('places monsters on free squares only, with new ids', () => {
    const one = ok(placeMonster(board, blank(), 'orc', at(1, 1)))
    const two = ok(placeMonster(board, one, 'goblin', at(2, 1)))
    expect(two.monsters.map((m) => m.id)).toEqual(['monster-1', 'monster-2'])
    expect(placeMonster(board, two, 'orc', at(1, 1)).ok).toBe(false)
    expect(placeMonster(board, two, 'orc', at(12, 8)).ok).toBe(false)
  })

  it('furniture stands inside one room', () => {
    expect(ok(placeFurniture(board, blank(), 'table', at(1, 1), 3, 2)).furniture).toHaveLength(1)
    expect(placeFurniture(board, blank(), 'table', at(3, 1), 3, 2).ok).toBe(false)
    expect(placeFurniture(board, blank(), 'chest', at(0, 0), 1, 1).ok).toBe(false)
  })

  it('a trap on furniture goes inside it; on the floor it lies on the square', () => {
    const withTable = ok(placeFurniture(board, blank(), 'chest', at(1, 1), 1, 1))
    const trapped = ok(placeTrap(board, withTable, 'spear', at(1, 1)))
    expect(trapped.traps[0]).toEqual({ id: 'trap-1', type: 'spear', furnitureId: 'furniture-1' })
    expect(placeTrap(board, trapped, 'pit', at(1, 1)).ok).toBe(false)
    const floor = ok(placeTrap(board, trapped, 'pit', at(0, 5)))
    expect(floor.traps[1].at).toEqual(at(0, 5))
    expect(validateQuest(board, floor)).toEqual([])
  })

  it('doors go on walls; tapping the same wall again removes the door or switches it to secret', () => {
    const door = ok(toggleDoor(board, blank(), at(1, 0), at(1, 1), false))
    expect(door.doors).toEqual([{ id: 'door-1', a: at(1, 0), b: at(1, 1) }])
    const secret = ok(toggleDoor(board, door, at(1, 1), at(1, 0), true))
    expect(secret.doors[0].secret).toBe(true)
    expect(ok(toggleDoor(board, secret, at(1, 0), at(1, 1), true)).doors).toEqual([])
    expect(toggleDoor(board, blank(), at(0, 0), at(1, 0), false).ok).toBe(false)
  })

  it('the stairs move to four free squares of one area', () => {
    expect(ok(moveStairs(board, blank(), at(1, 1))).stairs).toEqual(at(1, 1))
    expect(moveStairs(board, blank(), at(0, 0)).ok).toBe(false)
    const withMonster = ok(placeMonster(board, blank(), 'orc', at(2, 2)))
    expect(moveStairs(board, withMonster, at(1, 1)).ok).toBe(false)
  })

  it('erasing removes the top thing on a square: a furniture trap before its furniture', () => {
    const chest = ok(placeFurniture(board, blank(), 'chest', at(1, 1), 1, 1))
    const trapped = ok(placeTrap(board, chest, 'spear', at(1, 1)))
    const untrapped = ok(eraseAt(trapped, at(1, 1)))
    expect(untrapped.traps).toEqual([])
    expect(ok(eraseAt(untrapped, at(1, 1))).furniture).toEqual([])
    const rubble = ok(placeRubble(board, blank(), at(0, 0)))
    expect(ok(eraseAt(rubble, at(0, 0))).blocked).toEqual([])
    expect(eraseAt(blank(), at(0, 0)).ok).toBe(false)
  })

  it('treasure goes in a room and needs a description', () => {
    const quest = ok(addTreasure(board, blank(), 'A', ' Gold ring ', 20))
    expect(quest.treasures).toEqual([{ id: 'treasure-1', room: 'A', description: 'Gold ring', gold: 20 }])
    expect(addTreasure(board, blank(), '.', 'Gold', 5).ok).toBe(false)
    expect(addTreasure(board, blank(), 'A', ' ', 5).ok).toBe(false)
  })

  it('a copy gets a new id and title', () => {
    expect(copyQuest(blank(), 'q2', 'Copy')).toMatchObject({ id: 'q2', title: 'Copy', stairs: at(12, 8) })
  })
})

describe('quest validation', () => {
  it('names the squares of overlapping things', () => {
    const quest = { ...blank(), monsters: [{ id: 'm', type: 'orc', at: at(12, 8) }] }
    expect(validateQuest(board, quest)).toEqual(['The monster on M9 overlaps the stairs on M9'])
  })

  it('a quest needs a title', () => {
    expect(validateQuest(board, { ...blank(), title: ' ' })).toEqual(['The quest needs a title'])
  })

  it('a trap may lie under a monster but not under rubble', () => {
    const quest: Quest = {
      ...blank(),
      monsters: [{ id: 'm', type: 'orc', at: at(0, 0) }],
      blocked: [at(0, 1)],
      traps: [
        { id: 't1', type: 'pit', at: at(0, 0) },
        { id: 't2', type: 'pit', at: at(0, 1) },
      ],
    }
    expect(validateQuest(board, quest)).toEqual(['The trap on A2 is under the rubble on A2'])
  })

  it('furniture must stand inside one room, and two doors cannot share a wall', () => {
    const quest: Quest = {
      ...blank(),
      furniture: [{ id: 'f', type: 'table', at: at(3, 1), width: 3, height: 2 }],
      doors: [
        { id: 'd1', a: at(1, 0), b: at(1, 1) },
        { id: 'd2', a: at(1, 1), b: at(1, 0) },
      ],
    }
    expect(validateQuest(board, quest)).toEqual(['The furniture on D2 is not inside one room', 'Two doors on the wall B2–B1'])
  })
})
