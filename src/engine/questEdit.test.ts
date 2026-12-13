import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../data/board'
import type { Coord } from './coords'
import type { Quest } from './quest'
import {
  addNote,
  addTreasure,
  copyQuest,
  type EditResult,
  eraseAt,
  moveStairs,
  newQuest,
  placeFurniture,
  placeMonster,
  placeRubble,
  placeEntranceDoor,
  placeExit,
  placeExitDoor,
  placeTrap,
  removeNote,
  setObjective,
  setRoomName,
  toggleDoor,
  toggleNoteSquare,
  uniqueQuestTitle,
  updateNote,
} from './questEdit'
import { validateQuest } from './questValidation'

const board = STANDARD_BOARD
const at = (x: number, y: number): Coord => ({ x, y })
const ok = (result: EditResult): Quest => {
  if (!result.ok) throw new Error(result.reason)
  return result.quest
}
const OBJECTIVE = { text: 'Survive', goal: { kind: 'other' as const } }
/** A new quest with an objective: ready to play. */
const blank = () => setObjective(newQuest('q1', 'Test quest', 'orc'), OBJECTIVE)

describe('quest editor', () => {
  it('a new quest needs only an objective to be playable, with the stairs in the central room', () => {
    const fresh = newQuest('q1', 'Test quest', 'orc')
    expect(validateQuest(board, fresh)).toEqual(['The quest needs an objective'])
    expect(validateQuest(board, setObjective(fresh, OBJECTIVE))).toEqual([])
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

describe('quest texts, notes and exit', () => {
  it('notes get letters in order; a note gains and loses squares', () => {
    const first = ok(addNote(board, blank(), at(2, 2)))
    const second = ok(addNote(board, first, at(0, 0)))
    expect(second.notes!.map((n) => [n.letter, n.shownWhen])).toEqual([
      ['A', 'seen'],
      ['B', 'seen'],
    ])
    const id = second.notes![1].id
    const two = ok(toggleNoteSquare(board, second, id, at(20, 3)))
    expect(two.notes![1].squares).toEqual([at(0, 0), at(20, 3)])
    expect(toggleNoteSquare(board, ok(toggleNoteSquare(board, two, id, at(20, 3))), id, at(0, 0)).ok).toBe(false)
  })

  it('a note needs text', () => {
    const noted = ok(addNote(board, blank(), at(2, 2)))
    expect(validateQuest(board, noted)).toEqual(['Note A has no text'])
    const written = updateNote(noted, noted.notes![0].id, { text: 'The door creaks.', shownWhen: 'doorOpened' })
    expect(validateQuest(board, written)).toEqual([])
    expect(removeNote(written, written.notes![0].id).notes).toEqual([])
  })

  it('a room can be named; an empty name removes it', () => {
    const named = setRoomName(blank(), 'A', 'Library')
    expect(named.roomNames).toEqual({ A: 'Library' })
    expect(setRoomName(named, 'A', ' ').roomNames).toEqual({})
  })

  it('the objective must point to a treasure or monster still in the quest', () => {
    const quest = setObjective(blank(), { text: 'Find it', goal: { kind: 'treasure', treasureId: 'treasure-1' } })
    expect(validateQuest(board, quest)).toEqual(['The treasure of the objective is no longer in the quest'])
    expect(validateQuest(board, ok(addTreasure(board, quest, 'A', 'Idol', undefined)))).toEqual([])
  })

  it('the exit is 2×2 stairs apart from the entrance; tapping the entrance or erasing removes it', () => {
    const quest = ok(placeExit(board, blank(), at(1, 1)))
    expect(quest.exit).toEqual(at(1, 1))
    expect(validateQuest(board, quest)).toEqual([])
    expect(placeExit(board, blank(), at(11, 7)).ok).toBe(false)
    expect(placeMonster(board, quest, 'orc', at(2, 2)).ok).toBe(false)
    expect(ok(placeExit(board, quest, at(12, 8))).exit).toBeUndefined()
    expect(ok(eraseAt(quest, at(2, 2))).exit).toBeUndefined()
  })
})

describe('entrance and exit doors', () => {
  it('an entrance door goes on the edge of the board, not on a corner, and replaces the stairs', () => {
    expect(placeEntranceDoor(board, blank(), at(5, 5)).ok).toBe(false)
    expect(placeEntranceDoor(board, blank(), at(0, 0)).ok).toBe(false)
    const quest = ok(placeEntranceDoor(board, blank(), at(0, 9)))
    expect(quest.entranceDoor).toEqual(at(0, 9))
    expect(validateQuest(board, quest)).toEqual([])
    expect(ok(placeEntranceDoor(board, quest, at(0, 9))).entranceDoor).toBeUndefined()
    expect(ok(moveStairs(board, quest, at(1, 1))).entranceDoor).toBeUndefined()
  })

  it('an exit door replaces the exit stairs and nothing can be placed on it', () => {
    const stairs = ok(placeExit(board, blank(), at(1, 1)))
    const quest = ok(placeExitDoor(board, stairs, at(25, 9)))
    expect([quest.exit, quest.exitDoor]).toEqual([undefined, at(25, 9)])
    expect(placeMonster(board, quest, 'goblin', at(25, 9)).ok).toBe(false)
    expect(ok(eraseAt(quest, at(25, 9))).exitDoor).toBeUndefined()
  })
})

describe('quest titles', () => {
  it('a new quest whose title is taken gets "(copy)" and then a growing number', () => {
    expect(uniqueQuestTitle('Crypt', ['Cellar'])).toBe('Crypt')
    expect(uniqueQuestTitle('Crypt', ['crypt '])).toBe('Crypt (copy)')
    expect(uniqueQuestTitle('Crypt', ['Crypt', 'Crypt (copy)'])).toBe('Crypt (copy 2)')
    expect(uniqueQuestTitle('Crypt', ['Crypt', 'Crypt (copy)', 'Crypt (copy 2)'])).toBe('Crypt (copy 3)')
  })

  it('a copy of a copy counts from the original title', () => {
    expect(uniqueQuestTitle('Crypt (copy)', ['Crypt', 'Crypt (copy)'])).toBe('Crypt (copy 2)')
    expect(uniqueQuestTitle('Crypt (copy 2)', ['Crypt (copy 2)'])).toBe('Crypt (copy)')
  })
})
