import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { applyAction, attackOptions, type GameAction, type GameState, reachableDrops } from './game'
import { play, setupWith } from '../testUtils'

const orc = (id: string, x: number, y: number) => ({ id, type: 'orc', at: { x, y } })
const ogre = (id: string, x: number, y: number) => ({ id, type: 'ogre', at: { x, y } })
const hero = (state: GameState, id: string) => state.heroes.find((h) => h.id === id)!

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(english(result.reason))
  return result
}

const carrying = (state: GameState, heroId: string, items: string[]): GameState => ({
  ...state,
  heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, items } : h)),
})

const options = (state: GameState) => attackOptions(state).map((o) => `${o.monsterId}:${o.weapon ?? '-'}:${o.dice}`)

describe('weapons', () => {
  it('a hero starts with the weapon of their class', () => {
    const state = play({ ...setupWith(), heroes: [{ id: 'r', name: 'Rogue', heroClass: 'rogue' }] }, [])
    expect(hero(state, 'r').items).toEqual(['Dagger'])
  })

  it('the weapon replaces the class attack dice; without one the class dice are used', () => {
    const start = play(setupWith({ monsters: [ogre('ogre', 1, 0)] }), [])
    expect(options(start)).toEqual(['ogre:-:2'])
    expect(options(carrying(start, 'h1', ['Sword', 'Rope']))).toEqual(['ogre:Sword:3'])
  })

  it('a class that may not use a weapon carries it and hands it over, but never attacks with it', () => {
    const party = { ...setupWith({ monsters: [ogre('ogre', 0, 1)] }), heroes: [{ id: 'm', name: 'Mage', heroClass: 'mage', spellElements: ['earth', 'fire'] }] }
    const start = play(party, [])
    expect(options(carrying(start, 'm', ['Axe']))).toEqual(['ogre:-:1'])
    expect(options(carrying(start, 'm', ['Axe', 'Dagger']))).toEqual(['ogre:Dagger:1'])
    expect(applyAction(carrying(start, 'm', ['Axe']), { type: 'attack', monsterId: 'ogre', damage: 1, weapon: 'Axe' }).ok).toBe(false)

    const pair = play({ ...setupWith(), heroes: [...party.heroes, { id: 'h', name: 'Hero', heroClass: 'hero' }] }, [])
    const given = apply(carrying(pair, 'm', ['Axe']), { type: 'giveItem', toHeroId: 'h', item: 'Axe' }).state
    expect(hero(given, 'h').items).toEqual(['Axe'])
  })

  it('a hero with several weapons chooses the one to attack with', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('ogre', 1, 0)] }), []), 'h1', ['Sword', 'Dagger'])
    expect(options(start)).toEqual(['ogre:Sword:3', 'ogre:Dagger:1'])
    expect(applyAction(start, { type: 'attack', monsterId: 'ogre', damage: 1 }).ok).toBe(false)
    const { state } = apply(start, { type: 'attack', monsterId: 'ogre', damage: 1, weapon: 'Dagger' })
    expect(hero(state, 'h1').items).toEqual(['Sword', 'Dagger'])
    expect(state.droppedItems).toEqual([])
  })

  it('a thrown weapon hits a monster in line of fire at any distance and lands on its square', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('ogre', 6, 0)] }), []), 'h1', ['Sword', 'Dagger'])
    expect(options(start)).toEqual(['ogre:Dagger:1'])
    const { state, events } = apply(start, { type: 'attack', monsterId: 'ogre', damage: 1, weapon: 'Dagger' })
    expect(events).toContainEqual({ type: 'weaponThrown', heroId: 'h1', item: 'Dagger', at: { x: 6, y: 0 } })
    expect(hero(state, 'h1').items).toEqual(['Sword'])
    expect(state.droppedItems).toEqual([{ heroId: 'h1', at: { x: 6, y: 0 }, gold: 0, items: ['Dagger'] }])
    expect(state.heroTurn.acted).toBe(true)
  })

  it('a thrown weapon can be picked up again from the same corridor', () => {
    const start = carrying(play(setupWith({ monsters: [orc('orc', 4, 0)] }), []), 'h1', ['Dagger'])
    const thrown = apply(start, { type: 'attack', monsterId: 'orc', damage: 1, weapon: 'Dagger' }).state
    expect(reachableDrops(thrown).map((d) => d.at)).toEqual([{ x: 4, y: 0 }])
    const { state } = apply(thrown, { type: 'pickUp', fromHeroId: 'h1' })
    expect(hero(state, 'h1').items).toEqual(['Dagger'])
    expect(state.droppedItems).toEqual([])
  })

  it('a crossbow shoots only monsters that are not adjacent, and is kept', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('near', 0, 1), ogre('far', 5, 0)] }), []), 'h1', ['Crossbow'])
    expect(options(start)).toEqual(['near:-:2', 'far:Crossbow:3'])
    const { state } = apply(start, { type: 'attack', monsterId: 'far', damage: 1, weapon: 'Crossbow' })
    expect(hero(state, 'h1').items).toEqual(['Crossbow'])
    expect(state.droppedItems).toEqual([])
  })

  it('ranged attacks need the target in line of fire: figures and walls block it', () => {
    const blocked = carrying(play(setupWith({ monsters: [ogre('front', 3, 0), ogre('behind', 5, 0)] }), []), 'h1', ['Dagger'])
    expect(options(blocked)).toEqual(['front:Dagger:1'])
    const behindWall = carrying(play(setupWith({ monsters: [ogre('room', 2, 2)] }), []), 'h1', ['Dagger'])
    expect(options({ ...behindWall, revealedMonsters: new Set(['room']) })).toEqual([])
  })

  it('a long weapon attacks a monster diagonally next to the hero; other weapons cannot', () => {
    const start = play(setupWith({ monsters: [ogre('ogre', 1, 1)] }), [])
    expect(options(carrying(start, 'h1', ['Sword']))).toEqual([])
    expect(options(start)).toEqual([])
    const withStaff = carrying(start, 'h1', ['Sword', 'Staff'])
    expect(options(withStaff)).toEqual(['ogre:Staff:1'])
    const { state } = apply(withStaff, { type: 'attack', monsterId: 'ogre', damage: 2, weapon: 'Staff' })
    expect(state.monsters[0].body).toBe(1)
  })

  it('thrown and shooting weapons also hit a monster diagonally next to the hero, in line of fire', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('ogre', 1, 1)] }), []), 'h1', ['Staff', 'Dagger', 'Crossbow'])
    expect(options(start)).toEqual(['ogre:Staff:1', 'ogre:Dagger:1', 'ogre:Crossbow:3'])
    const { state } = apply(start, { type: 'attack', monsterId: 'ogre', damage: 1, weapon: 'Dagger' })
    expect(state.droppedItems).toEqual([{ heroId: 'h1', at: { x: 1, y: 1 }, gold: 0, items: ['Dagger'] }])
  })

  it('a diagonal attack is not possible when a wall touches the corner', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('room', 1, 2)] }), []), 'h1', ['Staff', 'Dagger', 'Crossbow'])
    const nextToRoom: GameState = {
      ...start,
      heroes: start.heroes.map((h) => ({ ...h, position: { x: 0, y: 1 } })),
      revealedMonsters: new Set(['room']),
    }
    expect(options(nextToRoom)).toEqual([])
  })

  it('figures on both corner squares block thrown and shooting weapons, not long ones', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('ogre', 1, 1), orc('orc', 0, 1)] }, 2), []), 'h1', ['Staff', 'Dagger', 'Crossbow'])
    expect(options(start).filter((o) => o.startsWith('ogre'))).toEqual(['ogre:Staff:1'])
  })

  it('furniture does not block sight or line of fire', () => {
    const table = { id: 'table', type: 'table', at: { x: 1, y: 0 }, width: 1, height: 2 }
    const state = play(setupWith({ monsters: [ogre('ogre', 4, 0)], furniture: [table] }), [])
    expect(state.revealedMonsters.has('ogre')).toBe(true)
    expect(options(carrying(state, 'h1', ['Dagger']))).toEqual(['ogre:Dagger:1'])
  })

  it('figures on the corner squares do not block a diagonal attack', () => {
    const start = carrying(play(setupWith({ monsters: [ogre('ogre', 1, 1), orc('orc', 0, 1)] }, 2), []), 'h1', ['Staff'])
    expect(options(start).filter((o) => o.startsWith('ogre'))).toEqual(['ogre:Staff:1'])
  })
})
