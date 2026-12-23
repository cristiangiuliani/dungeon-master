import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../../data/board'
import { DEFAULT_RULES, FURNITURE_TYPES, QUEST_TYPES } from '../../data/rules'
import { areaIdAt } from '../board/board'
import { neighbors, squareKey } from '../board/coords'
import { furnitureSquares, type Quest } from './quest'
import { compileDraft, draftToFile, parseQuestDraft, type QuestDraft, shuffleQuest } from './questDraft'
import { parseQuestFile, questToFile } from '../files/questFile'
import { validateQuest } from './questValidation'

const ctx = (seed = 1) => ({
  board: STANDARD_BOARD,
  monsters: DEFAULT_RULES.monsters,
  traps: DEFAULT_RULES.traps,
  furniture: FURNITURE_TYPES,
  id: 'generated',
  seed,
})

const DRAFT: QuestDraft = {
  title: 'The Sunken Shrine',
  description: 'Something lives under the water.',
  intro: 'Water drips from the ceiling.',
  start: 'corridor',
  wanderingMonster: 'goblin',
  rewardGold: 50,
  objective: { text: 'Find the silver idol, then go back to the stairs.', goal: 'treasure' },
  rooms: [
    {
      room: 'F',
      name: 'Guard room',
      note: 'Two orcs play dice on a table.',
      monsters: [{ type: 'orc', count: 2 }],
      furniture: [{ type: 'table' }, { type: 'chest', trap: 'spear' }],
      traps: [],
    },
    {
      room: 'G',
      monsters: [{ type: 'skeleton', count: 1 }],
      furniture: [{ type: 'tomb' }],
      traps: ['pit'],
      treasure: { description: 'Silver idol', gold: 20, objective: true },
    },
  ],
  doors: [{ between: ['corridor', 'F'] }, { between: ['F', 'G'], secret: true }],
  corridorMonsters: [{ type: 'goblin', near: 'F' }],
  corridorTraps: [{ type: 'pit', near: 'G' }],
}

function compiled(draft: QuestDraft, seed = 1): Quest {
  const result = compileDraft(draft, ctx(seed))
  if (!result.ok) throw new Error(result.errors.join('\n'))
  return result.quest
}

const errorsOf = (draft: QuestDraft) => {
  const result = compileDraft(draft, ctx())
  return result.ok ? [] : result.errors
}

describe('quest drafts', () => {
  it('a draft becomes a playable quest with everything in its room', () => {
    const quest = compiled(DRAFT)
    expect(validateQuest(STANDARD_BOARD, QUEST_TYPES, quest).map(english)).toEqual([])
    expect(quest.title).toBe('The Sunken Shrine')
    expect(quest.roomNames).toEqual({ F: 'Guard room' })
    expect(quest.monsters.map((m) => [m.type, areaIdAt(STANDARD_BOARD, m.at)])).toEqual([
      ['orc', 'F'],
      ['orc', 'F'],
      ['skeleton', 'G'],
      ['goblin', '.'],
    ])
    for (const f of quest.furniture) {
      const room = f.type === 'tomb' ? 'G' : 'F'
      expect(furnitureSquares(f).every((c) => areaIdAt(STANDARD_BOARD, c) === room)).toBe(true)
    }
    const chest = quest.furniture.find((f) => f.type === 'chest')!
    expect(quest.traps).toContainEqual({ id: expect.any(String), type: 'spear', furnitureId: chest.id })
    expect(quest.objective?.goal).toEqual({ kind: 'treasure', treasureId: quest.treasures[0].id })
    expect(quest.notes).toEqual([expect.objectContaining({ letter: 'A', shownWhen: 'seen', text: 'Two orcs play dice on a table.' })])
  })

  it('doors are placed on the wall between the two areas named', () => {
    const quest = compiled(DRAFT)
    const joined = quest.doors.map((d) => [areaIdAt(STANDARD_BOARD, d.a), areaIdAt(STANDARD_BOARD, d.b)].sort().join(''))
    expect(joined).toEqual(['.F', 'FG'])
    expect(quest.doors[1].secret).toBe(true)
  })

  it('the same draft and seed always give the same quest', () => {
    expect(compiled(DRAFT, 7)).toEqual(compiled(DRAFT, 7))
  })

  it('furniture never cuts a room in two nor stands next to a door', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const quest = compiled(DRAFT, seed)
      const doorSquares = new Set(quest.doors.flatMap((d) => [squareKey(d.a), squareKey(d.b)]))
      const solid = new Set(quest.furniture.flatMap((f) => furnitureSquares(f).map(squareKey)))
      expect([...solid].some((k) => doorSquares.has(k))).toBe(false)
      for (const room of ['F', 'G']) {
        const free = STANDARD_BOARD.areas.get(room)!.squares.filter((c) => !solid.has(squareKey(c)))
        const reached = new Set([squareKey(free[0])])
        const queue = [free[0]]
        while (queue.length > 0) {
          for (const n of neighbors(queue.shift()!)) {
            const key = squareKey(n)
            if (free.some((c) => squareKey(c) === key) && !reached.has(key)) {
              reached.add(key)
              queue.push(n)
            }
          }
        }
        expect(reached.size).toBe(free.length)
      }
    }
  })

  it('a large monster gets two squares in its room', () => {
    const quest = compiled({
      ...DRAFT,
      objective: { text: 'Slay the dragon.', goal: 'monster' },
      rooms: [{ room: 'F', monsters: [{ type: 'dragon', count: 1, boss: true }], furniture: [], traps: [] }],
      doors: [{ between: ['corridor', 'F'] }],
      corridorMonsters: [],
      corridorTraps: [],
    })
    const dragon = quest.monsters[0]
    expect(dragon.tail).toBeDefined()
    expect(areaIdAt(STANDARD_BOARD, dragon.tail!)).toBe('F')
    expect(quest.objective?.goal).toEqual({ kind: 'monster', monsterId: dragon.id })
  })

  it('a door between areas that do not touch is refused, saying what the room touches', () => {
    const errors = errorsOf({ ...DRAFT, doors: [...DRAFT.doors, { between: ['A', 'T'] }] })
    expect(errors).toEqual([expect.stringMatching(/room A and room T cannot be placed.*Room A touches the corridor, room B, room C$/)])
  })

  it('an unreachable exit room is reported once', () => {
    expect(errorsOf({ ...DRAFT, exit: 'G', doors: [{ between: ['corridor', 'F'] }] })).toEqual([
      'Room G cannot be reached from the start: add a door',
    ])
  })

  it('a room without a door to it cannot be reached', () => {
    expect(errorsOf({ ...DRAFT, doors: [{ between: ['corridor', 'F'] }] })).toEqual(['Room G cannot be reached from the start: add a door'])
  })

  it('furniture that does not fit in the room is refused', () => {
    const tooMuch = { room: 'M', monsters: [], furniture: [{ type: 'table' }, { type: 'tomb' }], traps: [] }
    const errors = errorsOf({ ...DRAFT, rooms: [...DRAFT.rooms, tooMuch], doors: [...DRAFT.doors, { between: ['corridor', 'M'] }] })
    expect(errors).toEqual([
      'Room M: no space for the table (3×2); choose a bigger room or less furniture',
      'Room M: no space for the tomb (3×2); choose a bigger room or less furniture',
    ])
  })

  it('unknown types and areas are refused, listing the known ones', () => {
    const errors = errorsOf({
      ...DRAFT,
      start: 'Z',
      rooms: [{ room: 'F', monsters: [{ type: 'troll', count: 1 }], furniture: [], traps: [] }],
    })
    expect(errors).toEqual([expect.stringMatching(/^The start "Z" is not an area of the board: use a room letter \(A, B, .*V\) or "corridor"$/)])
    const troll = { room: 'F', monsters: [{ type: 'troll', count: 3 }], furniture: [], traps: [] }
    const other = { text: 'Survive.', goal: 'other' } as const
    expect(errorsOf({ ...DRAFT, objective: other, rooms: [troll], doors: [{ between: ['corridor', 'F'] }] })).toEqual([
      expect.stringMatching(/^Room F: monster "troll" is unknown: use one of "goblin", "orc"/),
    ])
  })

  it('a treasure objective needs exactly one treasure to find', () => {
    const second = { room: 'K', monsters: [], furniture: [], traps: [], treasure: { description: 'Rusty key' } }
    const unmarked = DRAFT.rooms.map((r) => (r.treasure ? { ...r, treasure: { description: 'Silver idol' } } : r))
    const errors = errorsOf({ ...DRAFT, rooms: [...unmarked, second], doors: [...DRAFT.doors, { between: ['corridor', 'K'] }] })
    expect(errors).toEqual(['The objective is a treasure: mark exactly one room treasure with "objective": true'])
  })

  it('the language of the draft becomes the language of the quest, by its code', () => {
    expect(compiled({ ...DRAFT, language: 'IT' }).language).toBe('it')
    expect(compiled({ ...DRAFT, language: 'klingon' }).language).toBeUndefined()
    expect(compiled(DRAFT).language).toBeUndefined()
  })

  it('a draft file is read even when a chat model wraps it in text', () => {
    const text = `Here is your quest:\n\`\`\`json\n${draftToFile(DRAFT)}\n\`\`\`\nHave fun!`
    expect(parseQuestDraft(text)).toEqual({ ok: true, draft: DRAFT })
  })

  it('a damaged draft file is refused with the reason', () => {
    const file = JSON.parse(draftToFile(DRAFT))
    file.draft.objective.goal = 'escape'
    expect(parseQuestDraft(JSON.stringify(file))).toEqual({
      ok: false,
      reason: 'The quest draft file is damaged: The objective goal must be "treasure", "monster" or "other"',
    })
    expect(parseQuestDraft('{"format":"dungeon-master-quest"}')).toEqual({ ok: false, reason: 'The file is not a quest draft file' })
  })
})

describe('shuffling a quest', () => {
  const { seed: _seed, ...shuffleCtx } = { ...ctx(), id: 'shuffled' }

  /** What stands in each named room, wherever the room is on the board. */
  const contents = (q: Quest) => {
    const named = (c: { x: number; y: number }) => q.roomNames?.[areaIdAt(STANDARD_BOARD, c)] ?? areaIdAt(STANDARD_BOARD, c)
    return {
      monsters: q.monsters.map((m) => `${m.type} in ${named(m.at)}`).sort(),
      furniture: q.furniture.map((f) => `${f.type} in ${named(f.at)}`).sort(),
      treasures: q.treasures.map((t) => `${t.description} in ${q.roomNames?.[t.room] ?? t.room}`),
      notes: q.notes?.map((n) => `${n.text} in ${named(n.squares[0])}`),
    }
  }
  /** Pairs of named rooms (or the corridor) joined by a door. */
  const links = (q: Quest) =>
    q.doors
      .map((d) => [d.a, d.b].map((c) => q.roomNames?.[areaIdAt(STANDARD_BOARD, c)] ?? areaIdAt(STANDARD_BOARD, c)).sort().join(' / '))
      .sort()
  const named: QuestDraft = { ...DRAFT, rooms: DRAFT.rooms.map((r) => ({ ...r, name: `Room of ${r.room}` })) }

  it('a shuffled quest keeps the language of the quest', () => {
    const quest = { ...compiled({ ...named, language: 'en' }), language: 'it' as const }
    const result = shuffleQuest(quest, shuffleCtx, 5)
    expect(result.ok && result.quest.language).toBe('it')
  })

  it('a shuffled quest keeps its contents, texts and doors between the same rooms, elsewhere on the board', () => {
    const quest = compiled(named, 3)
    const moved = new Set<string>()
    for (let seed = 1; seed <= 10; seed++) {
      const result = shuffleQuest(quest, shuffleCtx, seed)
      if (!result.ok) throw new Error(result.errors.join('\n'))
      const shuffled = result.quest
      expect(validateQuest(STANDARD_BOARD, QUEST_TYPES, shuffled).map(english)).toEqual([])
      expect(contents(shuffled)).toEqual(contents(quest))
      expect(links(shuffled)).toEqual(links(quest))
      expect(shuffled.description).toBe(named.description)
      expect(shuffled.intro).toBe(quest.intro)
      expect(shuffled.draft).toEqual(named)
      Object.keys(shuffled.roomNames ?? {}).forEach((room) => moved.add(room))
    }
    expect(moved.size).toBeGreaterThan(2)
  })

  it('a quest with no other rooms that fit is shuffled on its own squares', () => {
    // Room K is the only room of 30 squares: three tables and two orcs fit nowhere else.
    const big: QuestDraft = {
      ...DRAFT,
      objective: { text: 'Survive.', goal: 'other' },
      rooms: [{ room: 'K', monsters: [{ type: 'orc', count: 2 }], furniture: [{ type: 'table' }, { type: 'table' }, { type: 'table' }], traps: [] }],
      doors: [{ between: ['K', 'corridor'] }],
      corridorMonsters: [],
      corridorTraps: [],
    }
    const result = shuffleQuest(compiled(big), shuffleCtx, 1)
    if (!result.ok) throw new Error(result.errors.join('\n'))
    expect(result.quest.monsters.map((m) => areaIdAt(STANDARD_BOARD, m.at))).toEqual(['K', 'K'])
  })

  it('a quest made by hand cannot be shuffled', () => {
    const { draft: _draft, ...byHand } = compiled(DRAFT)
    expect(shuffleQuest(byHand, shuffleCtx, 1)).toEqual({ ok: false, errors: ['The quest was not made from a draft: it cannot be shuffled'] })
  })

  it('the draft travels with the quest in its file', () => {
    const quest = compiled(DRAFT)
    expect(parseQuestFile(questToFile(quest))).toEqual({ ok: true, quest })
  })
})
