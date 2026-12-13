import { describe, expect, it } from 'vitest'
import { applyAction, createGame, type GameAction, type GameState, leaveError } from './game'
import type { QuestNote } from './quest'
import { play, setupWith, steps } from './testUtils'

const roomDoor = { id: 'door-a', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
const toDoor: GameAction[] = [{ type: 'startMovement', points: 4 }, ...steps([1, 0], [2, 0], [2, 1])]
const intoRoomA: GameAction[] = [...toDoor, { type: 'openDoor', doorId: 'door-a' }, ...steps([2, 2]), { type: 'endMovement' }]

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(result.reason)
  return result
}

const note = (id: string, anchor: QuestNote['anchor']): QuestNote => ({ id, letter: id.toUpperCase(), text: `Note ${id}`, anchor })

describe('quest notes', () => {
  it('a room note is shown when the room is revealed', () => {
    const quest = { doors: [roomDoor], notes: [note('a', { kind: 'room', room: 'A' })] }
    const atDoor = play(setupWith(quest), toDoor)
    expect(atDoor.notesRead.size).toBe(0)
    const { state, events } = apply(atDoor, { type: 'openDoor', doorId: 'door-a' })
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'a' })
    expect(state.notesRead.has('a')).toBe(true)
  })

  it('a door note is shown when the door is opened', () => {
    const quest = { doors: [roomDoor], notes: [note('c', { kind: 'door', doorId: 'door-a' })] }
    const { events } = apply(play(setupWith(quest), toDoor), { type: 'openDoor', doorId: 'door-a' })
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'c' })
  })

  it('a square note is shown when a hero steps on one of its squares, once', () => {
    const quest = { notes: [note('b', { kind: 'squares', squares: [{ x: 3, y: 0 }, { x: 4, y: 0 }] })] }
    const before = play(setupWith(quest), [{ type: 'startMovement', points: 5 }, ...steps([1, 0], [2, 0])])
    const first = apply(before, { type: 'step', to: { x: 3, y: 0 } })
    expect(first.events).toContainEqual({ type: 'noteShown', noteId: 'b' })
    const second = apply(first.state, { type: 'step', to: { x: 4, y: 0 } })
    expect(second.events.some((e) => e.type === 'noteShown')).toBe(false)
  })

  it('a note on the room where the heroes start is shown at once', () => {
    const quest = { notes: [note('a', { kind: 'squares', squares: [{ x: 0, y: 0 }] })] }
    const { state, events } = createGame(setupWith(quest))
    expect(events).toContainEqual({ type: 'noteShown', noteId: 'a' })
    expect(state.notesRead.has('a')).toBe(true)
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
    expect(applyAction(createGame(treasure).state, { type: 'confirmObjective' }).ok).toBe(false)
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

  it('a hero leaves through a separate exit only after the objective', () => {
    const quest = { ...other, exit: { x: 2, y: 0 } }
    const onExit = play(setupWith(quest), [{ type: 'startMovement', points: 2 }, ...steps([1, 0], [2, 0]), { type: 'endMovement' }])
    expect(leaveError(onExit)).toBe('Achieve the objective before leaving through the exit')
    const { state } = apply(apply(onExit, { type: 'confirmObjective' }).state, { type: 'leaveDungeon' })
    expect(state.heroes[0].left).toBe('exit')
    expect(state.phase).toBe('victory')
  })

  it('a hero cannot leave away from the stairs or in the middle of a movement', () => {
    const moving = play(setupWith(other), [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    expect(leaveError(moving)).toBe('Finish the movement first')
    const away = apply(moving, { type: 'endMovement' }).state
    expect(leaveError(away)).toBe('The hero must stand on the exit or entrance stairs')
  })

  it('a hero who left is off the board and nothing more can be done once the quest is over', () => {
    const left = play(setupWith(other, 2), [{ type: 'leaveDungeon' }])
    expect(left.heroes[0].left).toBe('entrance')
    const over = apply(left, { type: 'leaveDungeon' }).state
    expect(applyAction(over, { type: 'endTurn' }).ok).toBe(false)
  })
})
