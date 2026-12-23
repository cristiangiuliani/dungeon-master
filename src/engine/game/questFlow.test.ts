import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { applyAction, createGame, type GameAction, type GameState, leaveError, stepsLeft } from './game'
import type { Quest, QuestNote } from '../quest/quest'
import { play, setupWith, steps, inEnglish } from '../testUtils'

const roomDoor = { id: 'door-a', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
const toDoor: GameAction[] = [{ type: 'startMovement', points: 4 }, ...steps([1, 0], [2, 0], [2, 1])]
const intoRoomA: GameAction[] = [...toDoor, { type: 'openDoor', doorId: 'door-a' }, ...steps([2, 2]), { type: 'endMovement' }]

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(english(result.reason))
  return result
}

const note = (id: string, shownWhen: QuestNote['shownWhen'], ...squares: [number, number][]): QuestNote => ({
  id,
  letter: id.toUpperCase(),
  text: `Note ${id}`,
  squares: squares.map(([x, y]) => ({ x, y })),
  shownWhen,
})

describe('quest notes', () => {
  it('a note is shown when one of its squares is seen: a letter in a room, when the room is revealed', () => {
    const quest = { doors: [roomDoor], notes: [note('a', 'seen', [3, 3])] }
    const atDoor = play(setupWith(quest), toDoor)
    expect(atDoor.notesRead.size).toBe(0)
    const { state, events } = apply(atDoor, { type: 'openDoor', doorId: 'door-a' })
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'a' })
    expect(state.notesRead.has('a')).toBe(true)
  })

  it('the same letter may stand in several places: the first one seen shows it', () => {
    const quest = { doors: [roomDoor], notes: [note('b', 'seen', [6, 3], [3, 3])] }
    const { events } = apply(play(setupWith(quest), toDoor), { type: 'openDoor', doorId: 'door-a' })
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'b' })
  })

  it('a door note is shown when a door next to one of its squares is opened, not when its square is seen', () => {
    const quest = { doors: [roomDoor], notes: [note('c', 'doorOpened', [2, 1])] }
    const atDoor = play(setupWith(quest), toDoor)
    expect(atDoor.notesRead.size).toBe(0)
    const { events } = apply(atDoor, { type: 'openDoor', doorId: 'door-a' })
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'c' })
  })

  it('a stepped note is shown when a hero steps on one of its squares, once', () => {
    const quest = { notes: [note('b', 'stepped', [3, 0], [4, 0])] }
    const before = play(setupWith(quest), [{ type: 'startMovement', points: 5 }, ...steps([1, 0], [2, 0])])
    const first = apply(before, { type: 'step', to: { x: 3, y: 0 } })
    expect(first.events).toContainEqual({ type: 'noteShown', noteId: 'b' })
    const second = apply(first.state, { type: 'step', to: { x: 4, y: 0 } })
    expect(second.events.some((e) => e.type === 'noteShown')).toBe(false)
  })

  it('a note seen from where the heroes start is shown at once', () => {
    const { state, events } = createGame(setupWith({ notes: [note('a', 'seen', [5, 0])] }))
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'a' })
    expect(state.notesRead.has('a')).toBe(true)
  })

  it('a manual note is shown only when the players open it, once', () => {
    const start = createGame(setupWith({ notes: [note('d', 'manual', [0, 0])] })).state
    expect(start.notesRead.size).toBe(0)
    const { state, events } = apply(start, { type: 'readNote', noteId: 'd' })
    expect(events).toEqual([{ type: 'noteShown', noteId: 'd' }])
    expect(inEnglish(applyAction(state, { type: 'readNote', noteId: 'd' })).ok).toBe(false)
  })

  it('a quest saved with notes on a room, a door or squares is read in the current shape', () => {
    const old = {
      notes: [
        { id: 'a', letter: 'A', text: 'Room', anchor: { kind: 'room', room: 'A' } },
        { id: 'c', letter: 'C', text: 'Door', anchor: { kind: 'door', doorId: 'door-a' } },
      ],
      doors: [roomDoor],
    } as unknown as Partial<Quest>
    const { state } = createGame(setupWith(old))
    expect(state.setup.quest.notes).toEqual([
      { id: 'a', letter: 'A', text: 'Room', squares: [{ x: 3, y: 2 }], shownWhen: 'seen' },
      { id: 'c', letter: 'C', text: 'Door', squares: [{ x: 2, y: 1 }], shownWhen: 'doorOpened' },
    ])
  })
})

describe('quest objective', () => {
  it('finding the objective treasure achieves the objective', () => {
    const quest = {
      doors: [roomDoor],
      treasures: [{ id: 'idol', room: 'A', description: 'Gold idol' }],
      objective: { text: 'Find the idol', goal: { kind: 'treasure' as const, treasureId: 'idol' } },
    }
    const { state, events } = apply(play(setupWith(quest), intoRoomA), { type: 'searchTreasure' })
    expect(events).toContainEqual({ type: 'objectiveAchieved' })
    expect(state.objectiveDone).toBe(true)
  })

  it('killing the objective monster achieves the objective', () => {
    const quest = {
      monsters: [{ id: 'boss', type: 'orc', at: { x: 2, y: 0 } }],
      objective: { text: 'Kill the boss', goal: { kind: 'monster' as const, monsterId: 'boss' } },
    }
    const next = play(setupWith(quest), [{ type: 'startMovement', points: 2 }, ...steps([1, 0]), { type: 'endMovement' }])
    const { state } = apply(next, { type: 'attack', monsterId: 'boss', damage: 1 })
    expect(state.objectiveDone).toBe(true)
  })

  it('the players confirm an objective the app cannot see, and only that kind', () => {
    const other = setupWith({ objective: { text: 'Free the prisoner', goal: { kind: 'other' } } })
    expect(apply(createGame(other).state, { type: 'confirmObjective' }).state.objectiveDone).toBe(true)
    const treasure = setupWith({ objective: { text: 'Find it', goal: { kind: 'treasure', treasureId: 't' } } })
    expect(inEnglish(applyAction(createGame(treasure).state, { type: 'confirmObjective' })).ok).toBe(false)
  })
})

describe('end of quest', () => {
  const other = { objective: { text: 'Survive', goal: { kind: 'other' as const } } }

  it('heroes going back to the entrance before the objective leave the quest unfinished', () => {
    const { state, events } = apply(createGame(setupWith(other)).state, { type: 'leaveDungeon' })
    expect(state.heroes[0].left).toBe('entrance')
    expect(state.phase).toBe('unfinished')
    expect(events).toContainEqual({ type: 'questEnded', outcome: 'unfinished', rewardEach: 0 })
  })

  it('without an exit, the entrance is the exit once the objective is achieved; the reward is split', () => {
    const quest = { ...other, rewardGold: 101 }
    const done = play(setupWith(quest, 2), [{ type: 'confirmObjective' }, { type: 'leaveDungeon' }])
    expect(done.phase).toBe('heroes')
    expect(done.activeHeroId).toBe('h2')
    const { state, events } = apply(done, { type: 'leaveDungeon' })
    expect(state.phase).toBe('victory')
    expect(state.heroes.map((h) => [h.left, h.gold])).toEqual([
      ['exit', 50],
      ['exit', 50],
    ])
    expect(events).toContainEqual({ type: 'questEnded', outcome: 'victory', rewardEach: 50 })
  })

  describe('with a treasure as the objective', () => {
    const quest = {
      doors: [roomDoor],
      rewardGold: 100,
      treasures: [{ id: 'idol', room: 'A', description: 'Gold idol' }],
      objective: { text: 'Find the idol', goal: { kind: 'treasure' as const, treasureId: 'idol' } },
    }
    // h1 finds the idol and is back on the stairs; h2 has not moved.
    const found = () =>
      play(setupWith(quest, 2), [
        { type: 'startMovement', points: 5 },
        ...steps([0, 1], [1, 1], [2, 1]),
        { type: 'openDoor', doorId: 'door-a' },
        ...steps([2, 2]),
        { type: 'endMovement' },
        { type: 'searchTreasure' },
        { type: 'endTurn' },
        { type: 'endTurn' },
        { type: 'startMovement', points: 5 },
        ...steps([2, 1], [1, 1], [0, 1]),
        { type: 'endMovement' },
      ])
    const idolOnTheFloor = (): GameState => {
      const state = found()
      return {
        ...state,
        heroes: state.heroes.map((h) => (h.id === 'h1' ? { ...h, dead: true, items: [] } : h)),
        droppedItems: [{ heroId: 'h1', at: { x: 0, y: 1 }, gold: 0, items: ['Gold idol'] }],
        activeHeroId: 'h2',
        heroTurn: { moved: false, acted: false },
      }
    }

    it('the quest is won when a hero leaves through the exit with it', () => {
      const { state } = apply(apply(found(), { type: 'leaveDungeon' }).state, { type: 'leaveDungeon' })
      expect(state.phase).toBe('victory')
      expect(state.heroes.map((h) => h.gold)).toEqual([50, 50])
    })

    it('the quest is unfinished when it is left behind, with no reward', () => {
      const { state, events } = apply(idolOnTheFloor(), { type: 'leaveDungeon' })
      expect(state.phase).toBe('unfinished')
      expect(events).toContainEqual({ type: 'questEnded', outcome: 'unfinished', rewardEach: 0 })
    })

    it('the quest is unfinished when its carrier retreats through the entrance and the exit is elsewhere', () => {
      const start = idolOnTheFloor()
      const carried = apply({ ...start, setup: { ...start.setup, quest: { ...start.setup.quest, exit: { x: 4, y: 0 } } } }, { type: 'pickUp', fromHeroId: 'h1' }).state
      const { state } = apply(carried, { type: 'leaveDungeon' })
      expect(state.heroes[1].left).toBe('entrance')
      expect(state.phase).toBe('unfinished')
      expect(state.heroes[1].gold).toBe(0)
    })

    it('another hero can pick it up from the fallen carrier and win; the reward goes to the survivors', () => {
      const carried = apply(idolOnTheFloor(), { type: 'pickUp', fromHeroId: 'h1' }).state
      const { state, events } = apply(carried, { type: 'leaveDungeon' })
      expect(state.phase).toBe('victory')
      expect(events).toContainEqual({ type: 'questEnded', outcome: 'victory', rewardEach: 100 })
    })
  })

  it('a hero leaves through a separate exit only after the objective', () => {
    const quest = { ...other, exit: { x: 2, y: 0 } }
    const onExit = play(setupWith(quest), [{ type: 'startMovement', points: 2 }, ...steps([1, 0], [2, 0]), { type: 'endMovement' }])
    expect(english(leaveError(onExit))).toBe('Achieve the objective before leaving through the exit')
    const { state } = apply(apply(onExit, { type: 'confirmObjective' }).state, { type: 'leaveDungeon' })
    expect(state.heroes[0].left).toBe('exit')
    expect(state.phase).toBe('victory')
  })

  it('a hero cannot leave away from the stairs or in the middle of a movement', () => {
    const moving = play(setupWith(other), [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    expect(english(leaveError(moving))).toBe('Finish the movement first')
    const away = apply(moving, { type: 'endMovement' }).state
    expect(english(leaveError(away))).toBe('The hero must stand on the exit or the entrance')
  })

  it('a hero who left is off the board and nothing more can be done once the quest is over', () => {
    const left = play(setupWith(other, 2), [{ type: 'leaveDungeon' }])
    expect(left.heroes[0].left).toBe('entrance')
    const over = apply(left, { type: 'leaveDungeon' }).state
    expect(inEnglish(applyAction(over, { type: 'endTurn' })).ok).toBe(false)
  })
})

describe('entrance and exit doors', () => {
  const door = { entranceDoor: { x: 0, y: 1 } }

  it('heroes start outside the entrance door, which is open: the corridor beyond it is seen', () => {
    const { state } = createGame(setupWith(door, 2))
    expect(state.heroes.every((h) => h.outside)).toBe(true)
    expect(state.revealedSquares.has('7,1')).toBe(true)
    expect(state.revealedSquares.has('0,0')).toBe(true)
  })

  it('coming in through the entrance door costs one step', () => {
    const { state, events } = apply(createGame(setupWith(door)).state, { type: 'startMovement', points: 3 })
    expect(events[0]).toEqual({ type: 'heroEntered', heroId: 'h1', at: { x: 0, y: 1 } })
    expect(state.heroes[0]).toMatchObject({ position: { x: 0, y: 1 }, outside: false })
    expect(stepsLeft(state.movement!)).toBe(2)
    expect(inEnglish(applyAction(state, { type: 'step', to: { x: 1, y: 1 } })).ok).toBe(true)
  })

  it('a hero cannot come in onto a monster inside the entrance door, and needs 2 points to pass a teammate there', () => {
    const blocked = createGame(setupWith({ ...door, monsters: [{ id: 'orc', type: 'orc', at: { x: 0, y: 1 } }] })).state
    expect(inEnglish(applyAction(blocked, { type: 'startMovement', points: 3 }))).toEqual({
      ok: false,
      reason: 'A monster stands inside the entrance door: the hero cannot come in yet',
    })
    const teammateInside = play(setupWith(door, 2), [{ type: 'startMovement', points: 1 }, { type: 'endMovement' }, { type: 'endTurn' }])
    expect(inEnglish(applyAction(teammateInside, { type: 'startMovement', points: 1 })).ok).toBe(false)
    expect(inEnglish(applyAction(teammateInside, { type: 'startMovement', points: 2 })).ok).toBe(true)
  })

  it('a hero outside can only come in or wait', () => {
    const start = createGame(setupWith(door)).state
    expect(inEnglish(applyAction(start, { type: 'searchTreasure' }))).toEqual({ ok: false, reason: 'The hero must enter the dungeon first' })
    expect(english(leaveError(start))).toBe('The hero has not entered the dungeon yet')
    expect(inEnglish(applyAction(start, { type: 'endTurn' })).ok).toBe(true)
  })

  it('the quest goes on while a hero still waits outside; a hero inside the door can retreat', () => {
    const inside = play(setupWith(door, 2), [{ type: 'startMovement', points: 1 }, { type: 'endMovement' }])
    const { state } = apply(inside, { type: 'leaveDungeon' })
    expect(state.heroes[0].left).toBe('entrance')
    expect(state.phase).toBe('heroes')
    expect(state.activeHeroId).toBe('h2')
  })

  it('after the objective, a hero on the exit door leaves through the exit', () => {
    const quest = {
      ...door,
      exitDoor: { x: 7, y: 1 },
      objective: { text: 'Cross the hall', goal: { kind: 'other' as const } },
    }
    const done = play(setupWith(quest), [
      { type: 'confirmObjective' },
      { type: 'startMovement', points: 8 },
      ...steps([1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]),
      { type: 'endMovement' },
    ])
    const { state, events } = apply(done, { type: 'leaveDungeon' })
    expect(events).toContainEqual({ type: 'heroLeft', heroId: 'h1', way: 'exit' })
    expect(state.phase).toBe('victory')
  })
})
