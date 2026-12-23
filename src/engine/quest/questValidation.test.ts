import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../../data/board'
import { QUEST_TYPES } from '../../data/rules'
import { SAMPLE_QUEST } from '../../data/sampleQuest'
import { squareLabel } from '../board/coords'
import type { Quest } from './quest'
import { validateQuest } from './questValidation'

const problems = (change: Partial<Quest>) => validateQuest(STANDARD_BOARD, QUEST_TYPES, { ...SAMPLE_QUEST, ...change }).map(english)
const [goblin, orc] = SAMPLE_QUEST.monsters

describe('quest validation of imported files', () => {
  it('a large monster with its head below the board is reported, not a crash', () => {
    const dragon = { id: 'dragon-1', type: 'dragon', at: { x: 5, y: 19 }, tail: { x: 5, y: 18 } }
    expect(problems({ monsters: [...SAMPLE_QUEST.monsters, dragon] })).toEqual(['The monster on F20 is outside the board'])
  })

  it('unknown monster, trap, furniture and wandering monster types are reported', () => {
    const quest = {
      monsters: [{ ...goblin, type: 'troll' }],
      traps: SAMPLE_QUEST.traps.map((t, i) => (i === 0 ? { ...t, type: 'acid' } : t)),
      furniture: SAMPLE_QUEST.furniture.map((f, i) => (i === 0 ? { ...f, type: 'piano' } : f)),
      wanderingMonster: 'troll',
    }
    expect(problems(quest)).toEqual([
      'The monster on K3 is of unknown type "troll"',
      `The furniture on ${squareLabel(SAMPLE_QUEST.furniture[0].at)} is of unknown type "piano"`,
      'Trap pit-1 is of unknown type "acid"',
      'The wandering monster is of unknown type "troll"',
    ])
  })

  it('the wandering monster cannot be a large monster', () => {
    expect(problems({ wanderingMonster: 'dragon' })).toEqual(['The wandering monster cannot be a large monster'])
  })

  it('the treasure of the objective may not share its description with another treasure', () => {
    const room = SAMPLE_QUEST.treasures[0].room
    const idol = { id: 'idol', room, description: 'Gold idol' }
    const other = { id: 'other', room, description: 'Gold idol' }
    const objective = { text: 'Find it', goal: { kind: 'treasure' as const, treasureId: 'idol' } }
    expect(problems({ treasures: [idol, { ...other, description: 'Silver cup' }], objective })).toEqual([])
    expect(problems({ treasures: [idol, other], objective })).toEqual([
      'Another treasure is also called "Gold idol": give the treasure of the objective its own description',
    ])
  })

  it('the treasure of the objective may not be named like a weapon, a potion or the tool kit', () => {
    const dagger = { id: 'dagger', room: SAMPLE_QUEST.treasures[0].room, description: 'dagger ' }
    const objective = { text: 'Find it', goal: { kind: 'treasure' as const, treasureId: 'dagger' } }
    expect(problems({ treasures: [dagger], objective })).toEqual([
      '"dagger " is an ordinary item: give the treasure of the objective its own description',
    ])
  })

  it('two items of the same kind may not share an id', () => {
    expect(problems({ monsters: [goblin, { ...orc, id: goblin.id }], doors: [...SAMPLE_QUEST.doors, { ...SAMPLE_QUEST.doors[0], a: { x: 4, y: 4 }, b: { x: 4, y: 5 } }] })).toContain(
      "Two of the quest's doors share the id door-west",
    )
    expect(problems({ monsters: [goblin, { ...orc, id: goblin.id }] })).toEqual(["Two of the quest's monsters share the id goblin-1"])
  })

  it('a large monster needs two squares and a small one only one', () => {
    expect(problems({ monsters: [...SAMPLE_QUEST.monsters, { id: 'dragon-1', type: 'dragon', at: { x: 2, y: 2 } }] })).toEqual([
      'The monster on C3 must take two squares',
    ])
    expect(problems({ monsters: [{ ...goblin, tail: { x: goblin.at.x, y: goblin.at.y + 1 } }, orc] })).toContain(
      'The monster on K3 takes only one square',
    )
  })

  it('huge furniture is refused without listing its squares', () => {
    const [first, ...rest] = SAMPLE_QUEST.furniture
    expect(problems({ furniture: [{ ...first, width: 99, height: 99 }, ...rest] })).toEqual([
      `The furniture on ${squareLabel(first.at)} must be 1×1, like the piece`,
      `The furniture on ${squareLabel(first.at)} has an impossible size`,
    ])
  })

  it('furniture takes the size of its piece, turned or not', () => {
    const table = SAMPLE_QUEST.furniture.find((f) => f.type === 'table')!
    const others = SAMPLE_QUEST.furniture.filter((f) => f !== table)
    expect(problems({ furniture: [...others, { ...table, width: 2, height: 2 }] })).toEqual([
      `The furniture on ${squareLabel(table.at)} must be 3×2, like the piece`,
    ])
    expect(problems({ furniture: [...others, { ...table, width: table.height, height: table.width }] })).not.toContain(
      `The furniture on ${squareLabel(table.at)} must be 3×2, like the piece`,
    )
  })
})
