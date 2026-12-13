import { describe, expect, it } from 'vitest'
import {
  applyAction,
  type GameAction,
  type GameSetup,
  type GameState,
  type HeroSetup,
  itemReceivers,
  reachableDrops,
} from './game'
import type { Quest } from './quest'
import { play, setupWith } from './testUtils'

const orc = (id: string, x: number, y: number) => ({ id, type: 'orc', at: { x, y } })
const hero = (state: GameState, id: string) => state.heroes.find((h) => h.id === id)!
const mage: HeroSetup = { id: 'mage', name: 'Mage', heroClass: 'mage', spellElements: ['earth', 'fire'] }

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(result.reason)
  return result
}

const carrying = (state: GameState, heroId: string, items: string[], body?: number): GameState => ({
  ...state,
  heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, items, body: body ?? h.body } : h)),
})

const withParty = (party: HeroSetup[], quest: Partial<Quest> = {}): GameSetup => ({ ...setupWith(quest), heroes: party })

describe('potions', () => {
  it('drinking a healing potion is not an action and heals the body points rolled, up to the maximum', () => {
    const start = carrying(play(setupWith(), []), 'h1', ['Healing potion', 'Rope'], 1)
    const { state, events } = apply(start, { type: 'drinkPotion', heroId: 'h1', item: 'Healing potion', body: 2 })
    expect(hero(state, 'h1').body).toBe(3)
    expect(hero(state, 'h1').items).toEqual(['Rope'])
    expect(state.heroTurn.acted).toBe(false)
    expect(events).toContainEqual({ type: 'potionDrunk', heroId: 'h1', item: 'Healing potion', body: 2 })

    const capped = apply(carrying(start, 'h1', ['Healing potion'], 3), { type: 'drinkPotion', heroId: 'h1', item: 'Healing potion', body: 6 })
    expect(hero(capped.state, 'h1').body).toBe(4)
  })

  it('a healing potion needs the body points rolled; other potions are reminders', () => {
    const start = carrying(play(setupWith(), []), 'h1', ['Healing potion', 'Strength potion', 'Rope'])
    expect(applyAction(start, { type: 'drinkPotion', heroId: 'h1', item: 'Healing potion' }).ok).toBe(false)
    expect(applyAction(start, { type: 'drinkPotion', heroId: 'h1', item: 'Strength potion', body: 1 }).ok).toBe(false)
    expect(applyAction(start, { type: 'drinkPotion', heroId: 'h1', item: 'Rope' }).ok).toBe(false)
    const { state } = apply(start, { type: 'drinkPotion', heroId: 'h1', item: 'Strength potion' })
    expect(hero(state, 'h1').items).toEqual(['Healing potion', 'Rope'])
  })

  it('a potion can be drunk in the monsters turn', () => {
    const start = carrying(play(setupWith({ monsters: [orc('orc', 2, 0)] }), [{ type: 'endTurn' }]), 'h1', ['Healing potion'], 2)
    expect(start.phase).toBe('monsters')
    const { state } = apply(start, { type: 'drinkPotion', heroId: 'h1', item: 'Healing potion', body: 1 })
    expect(hero(state, 'h1').body).toBe(3)
    expect(state.monsterPlan).toEqual(start.monsterPlan)
  })

  it('any item is handed to an adjacent hero when neither is next to a monster', () => {
    const start = carrying(play(setupWith({}, 2), []), 'h1', ['Healing potion', 'Sword'])
    expect(itemReceivers(start).map((h) => h.id)).toEqual(['h2'])
    const { state, events } = apply(start, { type: 'giveItem', toHeroId: 'h2', item: 'Sword' })
    expect(events).toContainEqual({ type: 'itemGiven', fromHeroId: 'h1', toHeroId: 'h2', item: 'Sword' })
    expect(hero(state, 'h1').items).toEqual(['Healing potion'])
    expect(hero(state, 'h2').items).toEqual(['Sword'])
    expect(state.heroTurn.acted).toBe(false)
    expect(applyAction(state, { type: 'giveItem', toHeroId: 'h2', item: 'Sword' }).ok).toBe(false)

    const nearMonster = carrying(play(setupWith({ monsters: [orc('orc', 2, 0)] }, 2), []), 'h1', ['Healing potion'])
    expect(itemReceivers(nearMonster)).toEqual([])
    expect(applyAction(nearMonster, { type: 'giveItem', toHeroId: 'h2', item: 'Healing potion' }).ok).toBe(false)
  })

  it('the old givePotion action of saved games still hands an item over', () => {
    const start = carrying(play(setupWith({}, 2), []), 'h1', ['Healing potion'])
    const { state } = apply(start, { type: 'givePotion', toHeroId: 'h2', item: 'Healing potion' })
    expect(hero(state, 'h2').items).toEqual(['Healing potion'])
  })
})

describe('death', () => {
  it('a hero at 0 body points with a healing potion can drink it and play goes on', () => {
    const start = carrying(play(setupWith({ monsters: [orc('orc', 1, 0)] }), [{ type: 'endTurn' }]), 'h1', ['Healing potion'])
    const { state: dying, events } = apply(start, { type: 'resolveMonster', damage: 4 })
    expect(events).toContainEqual({ type: 'heroDying', heroId: 'h1' })
    expect(dying.pendingDeath).toEqual({ heroId: 'h1', resume: 'nextMonster' })
    expect(applyAction(dying, { type: 'endTurn' }).ok).toBe(false)

    const { state } = apply(dying, { type: 'drinkPotion', heroId: 'h1', item: 'Healing potion', body: 3 })
    expect(state.pendingDeath).toBeNull()
    expect(hero(state, 'h1')).toMatchObject({ body: 3, dead: false })
    expect(state.phase).toBe('heroes')
    expect(state.round).toBe(2)
  })

  it('a hero at 0 body points who is not saved dies', () => {
    const start = carrying(play(setupWith({ monsters: [orc('orc', 1, 0)] }), [{ type: 'endTurn' }]), 'h1', ['Healing potion'])
    const dying = apply(start, { type: 'resolveMonster', damage: 4 }).state
    const { state, events } = apply(dying, { type: 'acceptDeath' })
    expect(events).toContainEqual({ type: 'heroDied', heroId: 'h1' })
    expect(state.phase).toBe('defeat')
  })

  it('other heroes cannot save a dying hero', () => {
    const start = carrying(play(setupWith({ monsters: [orc('orc', 2, 0)] }, 2), [{ type: 'endTurn' }, { type: 'endTurn' }]), 'h2', [
      'Healing potion',
    ])
    const withPotion = carrying(start, 'h1', ['Healing potion'])
    const dying = apply(withPotion, { type: 'resolveMonster', damage: 4 }).state
    expect(dying.pendingDeath?.heroId).toBe('h2')
    expect(applyAction(dying, { type: 'drinkPotion', heroId: 'h1', item: 'Healing potion', body: 2 }).ok).toBe(false)
  })

  it('without a healing potion or spell the hero dies at once', () => {
    const start = carrying(play(setupWith({ monsters: [orc('orc', 1, 0)] }), [{ type: 'endTurn' }]), 'h1', ['Strength potion'])
    const { state, events } = apply(start, { type: 'resolveMonster', damage: 4 })
    expect(state.pendingDeath).toBeNull()
    expect(events).toContainEqual({ type: 'heroDied', heroId: 'h1' })
  })

  it('a caster at 0 body points can heal with a spell in their own turn, before acting', () => {
    const setup = withParty([mage], { traps: [{ id: 't1', type: 'spear', at: { x: 1, y: 0 } }] })
    const sprung = play(setup, [{ type: 'startMovement', points: 3 }, { type: 'step', to: { x: 1, y: 0 } }])
    const dying = apply(sprung, { type: 'resolveTrap', damage: 4 }).state
    expect(dying.pendingDeath).toEqual({ heroId: 'mage', resume: 'nextHero' })
    expect(applyAction(dying, { type: 'castSpell', spellId: 'flame', target: { kind: 'hero', heroId: 'mage' } }).ok).toBe(false)

    const { state } = apply(dying, { type: 'castSpell', spellId: 'heal', target: { kind: 'hero', heroId: 'mage' } })
    expect(hero(state, 'mage')).toMatchObject({ body: 3, dead: false })
    expect(state.pendingDeath).toBeNull()
    expect(state.movement).toBeNull()
    expect(state.round).toBe(2)
  })

  it('a caster who has already acted cannot heal with a spell at 0 body points', () => {
    const setup = withParty([mage], { monsters: [orc('orc', 1, 0)] })
    const start = play(setup, [{ type: 'endTurn' }])
    const { state } = apply(start, { type: 'resolveMonster', damage: 4 })
    expect(hero(state, 'mage').dead).toBe(true)
  })
})

describe("a fallen hero's gold and items", () => {
  it('stay on the square and a hero in the same corridor picks them up without an action', () => {
    const items = carrying(play(setupWith({ monsters: [orc('orc', 2, 0)] }, 2), [{ type: 'endTurn' }, { type: 'endTurn' }]), 'h2', [
      'Rope',
      'Healing potion',
    ])
    const start = { ...items, heroes: items.heroes.map((h) => (h.id === 'h2' ? { ...h, gold: 30 } : h)) }
    expect(applyAction(start, { type: 'acceptDeath' }).ok).toBe(false)
    const dying = apply(start, { type: 'resolveMonster', damage: 4 }).state
    const dead = apply(dying, { type: 'acceptDeath' }).state
    expect(dead.droppedItems).toEqual([{ heroId: 'h2', at: { x: 1, y: 0 }, gold: 30, items: ['Rope', 'Healing potion'] }])
    expect(hero(dead, 'h2')).toMatchObject({ gold: 0, items: [] })

    expect(dead.activeHeroId).toBe('h1')
    expect(reachableDrops(dead).map((d) => d.heroId)).toEqual(['h2'])
    const { state } = apply(dead, { type: 'pickUp', fromHeroId: 'h2' })
    expect(hero(state, 'h1')).toMatchObject({ gold: 30, items: ['Rope', 'Healing potion'] })
    expect(state.droppedItems).toEqual([])
    expect(state.heroTurn.acted).toBe(false)
  })

  it('cannot be picked up from another room or corridor', () => {
    const start = play(setupWith(), [])
    const state: GameState = { ...start, droppedItems: [{ heroId: 'h9', at: { x: 2, y: 2 }, gold: 0, items: ['Rope'] }] }
    expect(reachableDrops(state)).toEqual([])
    expect(applyAction(state, { type: 'pickUp', fromHeroId: 'h9' }).ok).toBe(false)
  })
})
