import { msg } from '../../engine/messages'
import { describe, expect, it } from 'vitest'
import type { GameAction } from '../../engine/game/game'
import { play, setupWith, steps } from '../../engine/testUtils'
import { attackPreview, pickTargets, tapOnMap, targetsAt, trapOptions, withMovementEnd } from './mapTaps'

/** The middle of a square. */
const middle = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 })
const move = (points: number, ...path: [number, number][]): GameAction[] => [{ type: 'startMovement', points }, ...steps(...path)]

// The room AAA is x 1–3, y 2–3; the door is on its top wall, above (2, 2).
const door = { id: 'd', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }

describe('taps on the map', () => {
  it('picks a closed door only when the hero stands next to it', () => {
    const far = play(setupWith({ doors: [door] }), move(8, [1, 0]))
    expect(tapOnMap(far, { x: 2.5, y: 1.95 })).toBeNull()
    const near = play(setupWith({ doors: [door] }), move(8, [1, 0], [2, 0], [2, 1]))
    expect(tapOnMap(near, { x: 2.5, y: 1.95 })).toEqual({ kind: 'door', doorId: 'd' })
    expect(tapOnMap(near, middle(2, 2))).toEqual({ kind: 'door', doorId: 'd' })
  })

  it('never gives away a secret door not found yet', () => {
    const near = play(setupWith({ doors: [{ ...door, secret: true }] }), move(8, [1, 0], [2, 0], [2, 1]))
    expect(tapOnMap(near, { x: 2.5, y: 1.95 })).toEqual({ kind: 'hero', heroId: 'h1' })
    expect(tapOnMap(near, middle(2, 2))).toBeNull()
  })

  it('takes the next square of the path as a step', () => {
    const state = play(setupWith(), move(5, [1, 0]))
    expect(tapOnMap(state, middle(2, 0))).toEqual({ kind: 'step', to: { x: 2, y: 0 } })
    expect(tapOnMap(state, middle(5, 0))).toBeNull()
  })

  it('opens a revealed monster, in the middle of a movement too', () => {
    const state = play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 3, y: 0 } }] }), move(5, [1, 0]))
    expect(tapOnMap(state, middle(3, 0))).toEqual({ kind: 'monster', monsterId: 'm' })
  })

  it('never gives away a monster not seen yet', () => {
    const state = play(setupWith({ doors: [door], monsters: [{ id: 'm', type: 'orc', at: { x: 3, y: 3 } }] }), move(5, [1, 0]))
    expect(tapOnMap(state, middle(3, 3))).toBeNull()
  })

  it('never gives away a hidden trap: its square is a step like any other', () => {
    const state = play(setupWith({ traps: [{ id: 't', type: 'pit', at: { x: 2, y: 0 } }] }), move(5, [1, 0]))
    expect(tapOnMap(state, middle(2, 0))).toEqual({ kind: 'step', to: { x: 2, y: 0 } })
  })

  it('opens a known trap on the way, instead of stepping on it', () => {
    const state = play(setupWith({ traps: [{ id: 't', type: 'pit', at: { x: 2, y: 0 } }] }), [
      { type: 'searchTraps' },
      ...move(5, [1, 0]),
    ])
    expect(tapOnMap(state, middle(2, 0))).toEqual({ kind: 'trap', trapId: 't' })
  })

  it('picks only the targets offered', () => {
    const state = play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 2, y: 0 } }, { id: 'far', type: 'orc', at: { x: 6, y: 0 } }] }), [
      ...move(5, [1, 0]),
      { type: 'endMovement' },
    ])
    const targets = pickTargets(state, { kind: 'attack' })
    expect(targets).toEqual([{ kind: 'monster', monsterId: 'm' }])
    expect(targetsAt(state, targets, middle(6, 0))).toEqual([])
    expect(targetsAt(state, targets, middle(2, 0))).toHaveLength(1)
  })
})

describe('attack from the monster popup', () => {
  const monsters = [{ id: 'm', type: 'orc', at: { x: 2, y: 0 } }]

  it('is offered in the middle of a movement, as if it had ended', () => {
    const state = play(setupWith({ monsters }), move(5, [1, 0]))
    const preview = attackPreview(state, 'm')
    expect(preview.error).toBeNull()
    expect(preview.options).toHaveLength(1)
    expect(preview.state.movement).toBeNull()
    expect(state.movement).not.toBeNull()
  })

  it('says why there is none out of reach, or after the action', () => {
    expect(attackPreview(play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 5, y: 0 } }] }), []), 'm').error).toBe('unreachable')
    const acted = play(setupWith({ monsters: [{ id: 'm', type: 'ogre', at: { x: 2, y: 0 } }] }), [
      ...move(5, [1, 0]),
      { type: 'endMovement' },
      { type: 'attack', monsterId: 'm', damage: 1 },
    ])
    expect(attackPreview(acted, 'm').error).toEqual(msg('alreadyActed'))
  })
})

describe('known traps', () => {
  const traps = [{ id: 't', type: 'pit', at: { x: 2, y: 0 } }]
  const nextToIt = (heroClass: string) => {
    const setup = setupWith({ traps })
    return play({ ...setup, heroes: [{ ...setup.heroes[0], heroClass }] }, [
      { type: 'searchTraps' },
      { type: 'endTurn' },
      ...move(1, [1, 0]),
      { type: 'endMovement' },
    ])
  }

  it('are offered for disarming only to a hero who can disarm them', () => {
    expect(trapOptions(nextToIt('dwarf')).map((t) => t.trap.id)).toEqual(['t'])
    expect(trapOptions(nextToIt('hero'))).toEqual([])
  })
})

describe('end of the movement', () => {
  const jump: GameAction = { type: 'jump', over: { x: 2, y: 0 }, success: true }
  const traps = [{ id: 't', type: 'pit', at: { x: 2, y: 0 } }]

  it('comes by itself after a jump that uses the last points', () => {
    // Steps on the stairs are free: both points are left for the jump.
    const last = play(setupWith({ traps }), [{ type: 'searchTraps' }, ...move(2, [1, 0])])
    expect(withMovementEnd(last, [jump])).toEqual([jump, { type: 'endMovement' }])
    const more = play(setupWith({ traps }), [{ type: 'searchTraps' }, ...move(3, [1, 0])])
    expect(withMovementEnd(more, [jump])).toEqual([jump])
  })
})
