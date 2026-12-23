import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { squareKey } from '../board/coords'
import {
  applyAction,
  canUndoLast,
  createGame,
  endMovementError,
  type GameAction,
  openableDoors,
  replay,
  stepError,
  stepsLeft,
  validSteps,
} from './game'
import { play, setupWith, steps } from '../testUtils'

const roomDoor = { id: 'door-a', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
const isRevealed = (state: { revealedSquares: ReadonlySet<string> }, x: number, y: number) =>
  state.revealedSquares.has(squareKey({ x, y }))

describe('game start', () => {
  it('places heroes on the stairs in turn order', () => {
    const { state } = createGame(setupWith({}, 3))
    expect(state.heroes.map((h) => h.position)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ])
  })

  it('reveals the corridor in sight but not the rooms behind walls', () => {
    const { state, events } = createGame(setupWith())
    expect(isRevealed(state, 7, 0)).toBe(true)
    expect(isRevealed(state, 0, 4)).toBe(true)
    expect(isRevealed(state, 1, 2)).toBe(false)
    expect(events).toHaveLength(1)
  })

  it('reveals doors next to revealed squares, but not secret doors', () => {
    const secret = { id: 'secret', a: { x: 6, y: 1 }, b: { x: 6, y: 2 }, secret: true }
    const { state } = createGame(setupWith({ doors: [roomDoor, secret] }))
    expect(state.revealedDoors.has('door-a')).toBe(true)
    expect(state.revealedDoors.has('secret')).toBe(false)
  })

  it('does not reveal monsters in unseen rooms', () => {
    const { state } = createGame(setupWith({ monsters: [{ id: 'm1', type: 'orc', at: { x: 3, y: 3 } }] }))
    expect(state.revealedMonsters.has('m1')).toBe(false)
  })
})

describe('step-by-step movement', () => {
  it('moves one square at a time and counts the steps left', () => {
    // The step from one stairs square to the other is free.
    const state = play(setupWith(), [{ type: 'startMovement', points: 4 }, ...steps([1, 0], [2, 0], [3, 0])])
    expect(state.heroes[0].position).toEqual({ x: 3, y: 0 })
    expect(stepsLeft(state.movement!)).toBe(2)
  })

  it('steps between squares of the stairs are free: points count from where the hero leaves them', () => {
    const state = play(setupWith(), [{ type: 'startMovement', points: 1 }, ...steps([1, 0], [1, 1], [2, 1])])
    expect(state.heroes[0].position).toEqual({ x: 2, y: 1 })
    expect(stepsLeft(state.movement!)).toBe(0)
  })

  it('rejects diagonal and non-adjacent steps', () => {
    const state = play(setupWith(), [{ type: 'startMovement', points: 4 }])
    expect(english(stepError(state, { x: 1, y: 1 }))).toMatch(/diagonals/)
    expect(english(stepError(state, { x: 2, y: 0 }))).toMatch(/diagonals/)
  })

  it('does not exceed the movement points', () => {
    const state = play(setupWith(), [{ type: 'startMovement', points: 1 }, ...steps([1, 0], [2, 0])])
    expect(english(stepError(state, { x: 3, y: 0 }))).toMatch(/No movement points/)
  })

  it('cannot walk through walls or closed doors', () => {
    const state = play(setupWith({ doors: [roomDoor] }), [
      { type: 'startMovement', points: 4 },
      ...steps([1, 0], [1, 1]),
    ])
    expect(english(stepError(state, { x: 1, y: 2 }))).toMatch(/wall or a closed door/)
    const atDoor = play(setupWith({ doors: [roomDoor] }), [
      { type: 'startMovement', points: 4 },
      ...steps([1, 0], [2, 0], [2, 1]),
    ])
    expect(english(stepError(atDoor, { x: 2, y: 2 }))).toMatch(/wall or a closed door/)
  })

  it('cannot walk through monsters', () => {
    const state = play(setupWith({ monsters: [{ id: 'm1', type: 'orc', at: { x: 2, y: 0 } }] }), [
      { type: 'startMovement', points: 4 },
      ...steps([1, 0]),
    ])
    expect(english(stepError(state, { x: 2, y: 0 }))).toMatch(/monsters/)
  })

  it('cannot walk onto furniture or rubble', () => {
    const state = play(
      setupWith({
        furniture: [{ id: 'f1', type: 'chest', at: { x: 1, y: 0 }, width: 1, height: 1 }],
        blocked: [{ x: 0, y: 1 }],
      }),
      [{ type: 'startMovement', points: 4 }],
    )
    expect(validSteps(state)).toEqual([])
  })

  it('can pass through a teammate but cannot stop on their square', () => {
    const setup = setupWith({}, 2)
    const onTeammate = play(setup, [{ type: 'startMovement', points: 4 }, ...steps([1, 0])])
    expect(english(endMovementError(onTeammate))).toMatch(/cannot stop/)
    const past = play(setup, [{ type: 'startMovement', points: 4 }, ...steps([1, 0], [2, 0])])
    expect(english(endMovementError(past))).toBeNull()
  })

  it('the last step cannot end on a teammate', () => {
    const state = play(setupWith({}, 2), [{ type: 'startMovement', points: 1 }])
    expect(english(stepError(state, { x: 1, y: 0 }))).toBe('The hero has no steps left to move on from there')
  })

  it('cannot end the turn during a movement', () => {
    const state = play(setupWith({}, 2), [{ type: 'startMovement', points: 2 }])
    expect(applyAction(state, { type: 'endTurn' }).ok).toBe(false)
  })
})

describe('traps', () => {
  it('hero stops on a hidden trap', () => {
    const setup = setupWith({ traps: [{ id: 't1', type: 'pit', at: { x: 2, y: 0 } }] })
    let state = play(setup, [{ type: 'startMovement', points: 6 }, ...steps([1, 0])])
    const result = applyAction(state, { type: 'step', to: { x: 2, y: 0 } })
    if (!result.ok) throw new Error(english(result.reason))
    state = result.state

    expect(result.events).toContainEqual({ type: 'trapSprung', trapId: 't1', heroId: 'h1' })
    expect(state.heroes[0].position).toEqual({ x: 2, y: 0 })
    expect(stepsLeft(state.movement!)).toBe(0)
    expect(english(stepError(state, { x: 3, y: 0 }))).toMatch(/No movement points/)
    expect(english(endMovementError(state))).toMatch(/trap's effect/)
  })

  it('a sprung trap does not spring again', () => {
    const setup = setupWith({ traps: [{ id: 't1', type: 'spear', at: { x: 2, y: 0 } }] })
    const state = play(setup, [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0]),
      { type: 'resolveTrap', damage: 1 },
      { type: 'startMovement', points: 3 },
      ...steps([3, 0]),
    ])
    const result = applyAction(state, { type: 'step', to: { x: 2, y: 0 } })
    expect(result.ok && result.events.some((e) => e.type === 'trapSprung')).toBe(false)
  })
})

describe('doors and reveal', () => {
  const toDoor: GameAction[] = [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0], [2, 1])]

  it('opens a door only when standing next to it', () => {
    const start = play(setupWith({ doors: [roomDoor] }), [])
    expect(applyAction(start, { type: 'openDoor', doorId: 'door-a' }).ok).toBe(false)
    const atDoor = play(setupWith({ doors: [roomDoor] }), toDoor)
    expect(openableDoors(atDoor).map((d) => d.id)).toEqual(['door-a'])
  })

  it('opening a door reveals the whole room and the monsters inside', () => {
    const setup = setupWith({ doors: [roomDoor], monsters: [{ id: 'm1', type: 'orc', at: { x: 3, y: 3 } }] })
    const atDoor = play(setup, toDoor)
    const result = applyAction(atDoor, { type: 'openDoor', doorId: 'door-a' })
    if (!result.ok) throw new Error(english(result.reason))

    expect(isRevealed(result.state, 1, 2)).toBe(true)
    expect(isRevealed(result.state, 3, 3)).toBe(true)
    expect(result.state.revealedMonsters.has('m1')).toBe(true)
    expect(result.events).toContainEqual(expect.objectContaining({ type: 'revealed', monsterIds: ['m1'] }))
  })

  it('a secret door cannot be opened before it is discovered', () => {
    const secret = { id: 'secret', a: { x: 6, y: 1 }, b: { x: 6, y: 2 }, secret: true }
    const state = play(setupWith({ doors: [secret] }), [])
    expect(applyAction(state, { type: 'openDoor', doorId: 'secret' }).ok).toBe(false)
    expect(isRevealed(state, 6, 2)).toBe(false)
  })

  it('after a reveal mid-movement the hero can keep moving, but not into the new monsters', () => {
    const setup = setupWith({ doors: [roomDoor], monsters: [{ id: 'm1', type: 'orc', at: { x: 2, y: 2 } }] })
    const state = play(setup, [...toDoor, { type: 'openDoor', doorId: 'door-a' }])
    expect(stepsLeft(state.movement!)).toBe(1)
    expect(english(stepError(state, { x: 2, y: 2 }))).toMatch(/monsters/)
    expect(english(stepError(state, { x: 3, y: 1 }))).toBeNull()
  })
})

describe('opening doors', () => {
  it('is free: at any moment of the turn, even after moving and acting', () => {
    const atDoor = play(setupWith({ doors: [roomDoor] }), [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0], [2, 1]),
      { type: 'endMovement' },
      { type: 'searchTraps' },
    ])
    const result = applyAction(atDoor, { type: 'openDoor', doorId: 'door-a' })
    expect(result.ok && result.state.openDoors.has('door-a')).toBe(true)
  })
})

describe('undo and replay', () => {
  it('allows undoing the last action only if it showed nothing hidden', () => {
    const quiet = { action: { type: 'step', to: { x: 1, y: 0 } } as const, events: [] }
    const trap = { ...quiet, events: [{ type: 'trapSprung', trapId: 't', heroId: 'h1' } as const] }
    const reveal = {
      ...quiet,
      events: [{ type: 'revealed', squares: [], doorIds: ['d'], monsterIds: [], furnitureIds: [] } as const],
    }
    const kill = { action: { type: 'attack', monsterId: 'm', damage: 1 } as const, events: [{ type: 'monsterKilled', monsterId: 'm' } as const] }
    expect(canUndoLast([quiet])).toBe(true)
    expect(canUndoLast([kill])).toBe(true)
    expect(canUndoLast([trap])).toBe(false)
    expect(canUndoLast([reveal])).toBe(false)
    expect(canUndoLast([])).toBe(false)

    expect(canUndoLast([{ ...quiet, events: [{ type: 'treasureFound', heroId: 'h1', treasureId: 't' }] }])).toBe(false)
    expect(canUndoLast([{ ...quiet, events: [{ type: 'noteShown', noteId: 'n' }] }])).toBe(false)
  })

  it('a search for traps or secret doors cannot be undone, even when nothing is found', () => {
    for (const type of ['searchTraps', 'searchSecretDoors'] as const) {
      expect(canUndoLast(replay(setupWith(), [{ type }]).history)).toBe(false)
    }
    const pit = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 3, y: 0 } }] })
    expect(canUndoLast(replay(pit, [{ type: 'searchTraps' }]).history)).toBe(false)
    const door = setupWith({ doors: [{ ...roomDoor, secret: true }] })
    const found = replay(door, [{ type: 'searchSecretDoors' }])
    expect(found.state.revealedDoors.has('door-a')).toBe(true)
    expect(canUndoLast(found.history)).toBe(false)
  })

  it('replaying the log rebuilds the same state', () => {
    const setup = setupWith({ doors: [roomDoor] })
    const actions: GameAction[] = [
      { type: 'startMovement', points: 4 },
      ...steps([1, 0], [2, 0], [2, 1]),
      { type: 'openDoor', doorId: 'door-a' },
    ]
    const { state, history } = replay(setup, actions)
    expect(history).toHaveLength(actions.length)
    expect(state).toEqual(play(setup, actions))
  })
})
