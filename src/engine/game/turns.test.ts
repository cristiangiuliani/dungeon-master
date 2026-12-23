import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { applyAction, attackableMonsters, type GameAction, type GameState, unthreatenedPoints } from './game'
import { pickOne } from '../random'
import { play, setupWith, steps } from '../testUtils'

const orc = (id: string, x: number, y: number) => ({ id, type: 'orc', at: { x, y } })
const ogre = (id: string, x: number, y: number) => ({ id, type: 'ogre', at: { x, y } })
const monster = (state: GameState, id: string) => state.monsters.find((m) => m.id === id)!
const hero = (state: GameState, id: string) => state.heroes.find((h) => h.id === id)!

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(english(result.reason))
  return result
}

describe('turn order', () => {
  it('heroes play in order, then a new round starts with the first hero', () => {
    const setup = setupWith({}, 2)
    expect(play(setup, [{ type: 'endTurn' }]).activeHeroId).toBe('h2')
    const next = play(setup, [{ type: 'endTurn' }, { type: 'endTurn' }])
    expect(next.round).toBe(2)
    expect(next.activeHeroId).toBe('h1')
  })

  it('a hero moves only once per turn', () => {
    const state = play(setupWith(), [{ type: 'startMovement', points: 2 }, ...steps([1, 0]), { type: 'endMovement' }])
    expect(applyAction(state, { type: 'startMovement', points: 2 }).ok).toBe(false)
  })

  it('a hero can act before moving, but only once per turn', () => {
    const setup = setupWith({ monsters: [ogre('ogre', 0, 1)] })
    const state = play(setup, [{ type: 'attack', monsterId: 'ogre', damage: 1 }])
    expect(applyAction(state, { type: 'attack', monsterId: 'ogre', damage: 1 }).ok).toBe(false)
    expect(applyAction(state, { type: 'startMovement', points: 2 }).ok).toBe(true)
  })

  it('a hero cannot act in the middle of a movement', () => {
    const setup = setupWith({ monsters: [ogre('ogre', 2, 0)] })
    const state = play(setup, [{ type: 'startMovement', points: 2 }, ...steps([1, 0])])
    expect(applyAction(state, { type: 'attack', monsterId: 'ogre', damage: 1 }).ok).toBe(false)
  })
})

describe('unthreatened movement', () => {
  it('with no monster on the board each movement die may count as a 4', () => {
    expect(unthreatenedPoints(play(setupWith(), []))).toBe(8)
    const hidden = play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 6, y: 2 } }] }), [])
    expect(hidden.revealedMonsters.has('m')).toBe(false)
    expect(unthreatenedPoints(hidden)).toBe(8)
  })

  it('a monster on the board means rolling the dice', () => {
    const state = play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 4, y: 0 } }] }), [])
    expect(unthreatenedPoints(state)).toBeNull()
  })
})

describe('hero attack', () => {
  it('only adjacent monsters can be attacked, never diagonally', () => {
    const state = play(setupWith({ monsters: [ogre('near', 0, 1), ogre('diagonal', 1, 1), ogre('far', 3, 0)] }), [])
    expect(attackableMonsters(state).map((m) => m.id)).toEqual(['near'])
  })

  it('damage entered by the players lowers the monster body points', () => {
    const state = play(setupWith({ monsters: [ogre('ogre', 1, 0)] }), [{ type: 'attack', monsterId: 'ogre', damage: 2 }])
    expect(monster(state, 'ogre').body).toBe(1)
    expect(monster(state, 'ogre').dead).toBe(false)
  })

  it('a monster at 0 body points dies and no longer blocks the way', () => {
    const start = play(setupWith({ monsters: [orc('orc', 1, 0)] }), [])
    const { state, events } = apply(start, { type: 'attack', monsterId: 'orc', damage: 1 })
    expect(events).toContainEqual({ type: 'monsterKilled', monsterId: 'orc' })
    const moving = apply(state, { type: 'startMovement', points: 1 }).state
    expect(applyAction(moving, { type: 'step', to: { x: 1, y: 0 } }).ok).toBe(true)
  })
})

describe('monster turn', () => {
  it('a monster that can reach the nearest hero moves next to it and attacks', () => {
    const state = play(setupWith({ monsters: [orc('orc', 4, 0)] }), [{ type: 'endTurn' }])
    expect(state.phase).toBe('monsters')
    expect(state.monsterPlan).toEqual({
      monsterId: 'orc',
      from: { x: 4, y: 0 },
      to: { x: 1, y: 0 },
      targetHeroId: 'h1',
      attackDice: 3,
    })
  })

  it('a monster attacking from a sprung pit rolls one combat die fewer', () => {
    const setup = setupWith({ monsters: [orc('orc', 7, 0)], traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] })
    const state = play(setup, [
      { type: 'startMovement', points: 4 },
      ...steps([1, 0]),
      { type: 'resolveTrap', damage: 1 },
      { type: 'resolveMonster', damage: 0 },
      { type: 'startMovement', points: 2 },
      ...steps([0, 0]),
      { type: 'endMovement' },
      { type: 'endTurn' },
    ])
    expect(state.monsterPlan).toMatchObject({ monsterId: 'orc', to: { x: 1, y: 0 }, targetHeroId: 'h1', attackDice: 2 })
  })

  it('the damage entered is applied to the target and the monster ends on its square', () => {
    const state = play(setupWith({ monsters: [orc('orc', 4, 0)] }), [{ type: 'endTurn' }, { type: 'resolveMonster', damage: 2 }])
    expect(hero(state, 'h1').body).toBe(2)
    expect(monster(state, 'orc').position).toEqual({ x: 1, y: 0 })
    expect(state.phase).toBe('heroes')
    expect(state.round).toBe(2)
  })

  it('a monster too far away gets as close as it can and does not attack', () => {
    const state = play(setupWith({ monsters: [orc('orc', 7, 0)] }), [{ type: 'endTurn' }])
    expect(state.monsterPlan?.to).toEqual({ x: 4, y: 0 })
    expect(state.monsterPlan?.targetHeroId).toBeNull()
    expect(applyAction(state, { type: 'resolveMonster', damage: 1 }).ok).toBe(false)
  })

  it('monsters pass through other monsters', () => {
    // Rubble on C2: the second orc reaches the free square on A2 only through the first.
    const setup = setupWith({ monsters: [orc('first', 1, 0), orc('second', 2, 0)], blocked: [{ x: 2, y: 1 }] })
    const next = apply(play(setup, [{ type: 'endTurn' }]), { type: 'resolveMonster', damage: 0 }).state
    expect(next.monsterPlan).toMatchObject({ monsterId: 'second', to: { x: 0, y: 1 }, targetHeroId: 'h1' })
  })

  it('a monster whose move would end on another monster stops on the free square closest to its target', () => {
    const setup = setupWith({ monsters: [orc('first', 1, 0), orc('second', 4, 0)], blocked: [{ x: 2, y: 1 }] })
    const next = apply(play(setup, [{ type: 'endTurn' }]), { type: 'resolveMonster', damage: 0 }).state
    expect(next.monsterPlan).toMatchObject({ monsterId: 'second', to: { x: 2, y: 0 }, targetHeroId: null })
  })

  it('monsters do not stop on other monsters', () => {
    // The first orc takes the only free square next to the hero on row 0;
    // the second would need 5 steps to reach the other free side (A2), so it only approaches.
    const state = play(setupWith({ monsters: [orc('first', 2, 0), orc('second', 4, 0)] }), [{ type: 'endTurn' }])
    expect(state.monsterPlan).toMatchObject({ monsterId: 'first', to: { x: 1, y: 0 }, targetHeroId: 'h1' })
    const next = apply(state, { type: 'resolveMonster', damage: 0 }).state
    expect(next.monsterPlan).toMatchObject({ monsterId: 'second', targetHeroId: null })
    expect(next.monsterPlan?.to).not.toEqual({ x: 1, y: 0 })
  })

  it('a monster whose way is blocked by other figures still gets as close as it can', () => {
    // Rubble on A2 leaves B1 as the only square next to the hero, and the first orc takes it.
    const setup = setupWith({ monsters: [orc('first', 1, 0), orc('second', 3, 0)], blocked: [{ x: 0, y: 1 }] })
    const state = play(setup, [{ type: 'endTurn' }])
    const next = apply(state, { type: 'resolveMonster', damage: 0 }).state
    expect(next.monsterPlan).toMatchObject({ monsterId: 'second', to: { x: 2, y: 0 }, targetHeroId: null })
  })

  it('monsters do not pass through heroes', () => {
    // Rubble on B2 and A3: the only way to the free square next to h1 (A2) is through h2 on B1.
    const blocked = [{ x: 1, y: 1 }, { x: 0, y: 2 }]
    const setup = setupWith({ monsters: [orc('first', 2, 0), orc('second', 3, 0)], blocked }, 2)
    const start = play(setup, [{ type: 'endTurn' }, { type: 'endTurn' }])
    expect(start.monsterPlan).toMatchObject({ monsterId: 'first', to: { x: 2, y: 0 }, targetHeroId: 'h2' })
    const next = apply(start, { type: 'resolveMonster', damage: 0 }).state
    // The second orc can neither attack nor get closer, so it is skipped.
    expect(next.phase).toBe('heroes')
    expect(monster(next, 'second').position).toEqual({ x: 3, y: 0 })
  })

  it('furniture blocks monsters', () => {
    const chest = { id: 'chest', type: 'chest', at: { x: 1, y: 0 }, width: 1, height: 1 }
    const state = play(setupWith({ monsters: [orc('orc', 2, 0)], furniture: [chest] }), [{ type: 'endTurn' }])
    expect(state.monsterPlan).toMatchObject({ to: { x: 0, y: 1 }, targetHeroId: 'h1' })
  })

  it('monsters not yet revealed do not act', () => {
    const state = play(setupWith({ monsters: [orc('hidden', 3, 3)] }), [{ type: 'endTurn' }])
    expect(state.phase).toBe('heroes')
    expect(state.round).toBe(2)
    expect(monster(state, 'hidden').position).toEqual({ x: 3, y: 3 })
  })

  it('a hero at 0 body points dies; when all heroes die the quest is lost', () => {
    const start = play(setupWith({ monsters: [orc('orc', 1, 0)] }), [{ type: 'endTurn' }])
    const { state, events } = apply(start, { type: 'resolveMonster', damage: 4 })
    expect(events).toContainEqual({ type: 'heroDied', heroId: 'h1' })
    expect(hero(state, 'h1').dead).toBe(true)
    expect(state.phase).toBe('defeat')
  })

  it('dead heroes are skipped in the turn order', () => {
    const start = play(setupWith({ monsters: [orc('orc', 2, 0)] }, 2), [{ type: 'endTurn' }, { type: 'endTurn' }])
    expect(start.monsterPlan?.targetHeroId).toBe('h2')
    const state = apply(start, { type: 'resolveMonster', damage: 4 }).state
    expect(state.activeHeroId).toBe('h1')
    expect(apply(state, { type: 'endTurn' }).state.phase).toBe('monsters')
  })
})

describe('random choices', () => {
  it('are deterministic for a given generator state and cover every option', () => {
    const options = ['a', 'b', 'c']
    expect(pickOne(options, 7)).toEqual(pickOne(options, 7))
    const picked = new Set(Array.from({ length: 50 }, (_, seed) => pickOne(options, seed).item))
    expect(picked).toEqual(new Set(options))
  })

  it('do not consume randomness when there is only one option', () => {
    expect(pickOne(['only'], 7)).toEqual({ item: 'only', state: 7 })
  })
})

describe('removing a monster', () => {
  it('the players can take a revealed monster off the board at any time: it counts as killed', () => {
    const { state, events } = apply(play(setupWith({ monsters: [orc('orc', 4, 0)] }), []), { type: 'removeMonster', monsterId: 'orc' })
    expect(monster(state, 'orc').dead).toBe(true)
    expect(events).toContainEqual({ type: 'monsterKilled', monsterId: 'orc' })
  })

  it('a monster not seen yet cannot be removed', () => {
    const hidden = play(setupWith({ monsters: [orc('orc', 2, 3)] }), [])
    expect(hidden.revealedMonsters.has('orc')).toBe(false)
    expect(applyAction(hidden, { type: 'removeMonster', monsterId: 'orc' }).ok).toBe(false)
  })

  it('a monster cannot be removed while a trap effect is being settled', () => {
    const setup = setupWith({ monsters: [orc('orc', 6, 0)], traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] })
    const sprung = play(setup, [{ type: 'startMovement', points: 3 }, ...steps([1, 0])])
    expect(sprung.pendingTrap).not.toBeNull()
    expect(sprung.revealedMonsters.has('orc')).toBe(true)
    expect(applyAction(sprung, { type: 'removeMonster', monsterId: 'orc' }).ok).toBe(false)
  })

  it('removing the monster about to act lets the next monster play', () => {
    const state = play(setupWith({ monsters: [orc('first', 2, 0), orc('second', 6, 0)] }), [{ type: 'endTurn' }])
    expect(state.monsterPlan?.monsterId).toBe('first')
    const { state: after } = apply(state, { type: 'removeMonster', monsterId: 'first' })
    expect(after.monsterPlan?.monsterId).toBe('second')
  })

  it('a hero waiting outside can remove the monster inside the entrance door, then come in', () => {
    const setup = setupWith({ entranceDoor: { x: 0, y: 1 }, monsters: [orc('orc', 0, 1)] })
    const state = play(setup, [{ type: 'removeMonster', monsterId: 'orc' }])
    expect(applyAction(state, { type: 'startMovement', points: 2 }).ok).toBe(true)
  })
})
