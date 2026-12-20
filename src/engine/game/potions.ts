import { isAdjacent, sameSquare } from '../board/coords'
import { type ActionResult, fail, succeed } from './result'
import { heroClassStats, potionNamed, type PotionStats } from '../rules'
import { searchArea } from './search'
import { heroSpells, isSpellCast } from './spells'
import {
  activeHero,
  type DroppedItems,
  type GameEvent,
  type GameState,
  heroPhaseError,
  type HeroState,
  isEdgeClosed,
  isInDungeon,
  livingHeroes,
  livingMonsters,
  monsterSquares,
  type PendingDeath,
} from './state'

// ---------------------------------------------------------------------------
// Potions (First Light: drinking is not an action and can be done at any time)
// ---------------------------------------------------------------------------

/** The hero's items that are potions, one entry per item (duplicates kept). */
export function heroPotions(state: GameState, hero: HeroState): { item: string; potion: PotionStats }[] {
  return hero.items.flatMap((item) => {
    const potion = potionNamed(state.setup.rules, item)
    return potion ? [{ item, potion }] : []
  })
}

export const withoutOne = (items: readonly string[], item: string): string[] => {
  const index = items.indexOf(item)
  return index < 0 ? [...items] : [...items.slice(0, index), ...items.slice(index + 1)]
}

const maxBody = (state: GameState, hero: HeroState) => heroClassStats(state.setup.rules, hero.heroClass).body

export function drinkPotion(state: GameState, heroId: string, item: string, healed: number | undefined): ActionResult {
  const hero = state.heroes.find((h) => h.id === heroId)
  if (!hero || !isInDungeon(hero)) return fail('Only a living hero in the dungeon can drink a potion')
  if (!hero.items.includes(item)) return fail('The hero does not carry this item')
  const potion = potionNamed(state.setup.rules, item)
  if (!potion) return fail('This item is not a potion')
  const dying = state.pendingDeath
  if (dying && dying.heroId !== heroId) return fail('Only the dying hero can act now')
  if (dying && potion.effect.kind !== 'heal') return fail('Only a healing potion can save the hero')

  const twoAttacks = potion.effect.kind === 'twoAttacks'
  if (twoAttacks) {
    const error = twoAttacksError(state, heroId)
    if (error) return fail(error)
  }

  const heals = potion.effect.kind === 'heal'
  if (heals && (healed === undefined || !Number.isInteger(healed) || healed < 1)) {
    return fail('Enter the body points healed, rolled with the dice')
  }
  if (!heals && healed !== undefined) return fail('This potion does not heal')

  const body = heals ? Math.min(maxBody(state, hero), hero.body + healed!) : hero.body
  const heroes = state.heroes.map((h) => (h.id === heroId ? { ...h, body, items: withoutOne(h.items, item) } : h))
  const pendingDeath = dying && body > 0 ? null : state.pendingDeath
  const event: GameEvent = heals ? { type: 'potionDrunk', heroId, item, body: healed } : { type: 'potionDrunk', heroId, item }
  const heroTurn = twoAttacks ? { ...state.heroTurn, twoAttacks: 'ready' as const } : state.heroTurn
  return succeed({ ...state, heroes, pendingDeath, heroTurn }, [event])
}

/** A Heroic Brew works on this turn's attack, so it is drunk in the hero's own turn, before the action. */
export function twoAttacksError(state: GameState, heroId: string): string | null {
  const error = heroPhaseError(state)
  if (error) return error
  if (state.activeHeroId !== heroId || state.heroTurn.acted) return "This potion is drunk in the hero's own turn, before the action"
  if (state.heroTurn.twoAttacks) return 'This hero already has two attacks this turn'
  return null
}

/** Next to a revealed, living monster, with no wall in between. */
const nextToMonster = (state: GameState, hero: HeroState) =>
  livingMonsters(state).some(
    (m) =>
      state.revealedMonsters.has(m.id) &&
      monsterSquares(m).some((c) => isAdjacent(c, hero.position) && !isEdgeClosed(state, c, hero.position)),
  )

/** Heroes the active hero can hand an item to: adjacent, and neither of them next to a monster. */
export function itemReceivers(state: GameState): HeroState[] {
  if (heroPhaseError(state)) return []
  const giver = activeHero(state)
  if (nextToMonster(state, giver)) return []
  return livingHeroes(state).filter(
    (h) =>
      h.id !== giver.id &&
      isAdjacent(h.position, giver.position) &&
      !isEdgeClosed(state, h.position, giver.position) &&
      !nextToMonster(state, h),
  )
}

/** Handing an item over (a potion, a weapon, anything) is not an action; it is done in the giver's turn. */
export function giveItem(state: GameState, toHeroId: string, item: string): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  const giver = activeHero(state)
  if (!giver.items.includes(item)) return fail('The hero does not carry this item')
  if (!itemReceivers(state).some((h) => h.id === toHeroId)) {
    return fail('Items go to an adjacent hero, and neither hero may be next to a monster')
  }
  const heroes = state.heroes.map((h) =>
    h.id === giver.id ? { ...h, items: withoutOne(h.items, item) } : h.id === toHeroId ? { ...h, items: [...h.items, item] } : h,
  )
  return succeed({ ...state, heroes }, [{ type: 'itemGiven', fromHeroId: giver.id, toHeroId, item }])
}

// ---------------------------------------------------------------------------
// Wounds and death
// ---------------------------------------------------------------------------

/**
 * The healing spells a hero at 0 body points can save themself with: at any time outside their own
 * turn (wounded by a monster), but in their own turn only before acting (decided with the user).
 */
export function selfHealSpells(state: GameState, hero: HeroState) {
  const ownTurn = state.phase === 'heroes' && state.activeHeroId === hero.id
  if (ownTurn && state.heroTurn.acted) return []
  return heroSpells(state, hero).filter((s) => s.effect.kind === 'heal' && !isSpellCast(state, hero.id, s.id))
}

const canBeSaved = (state: GameState, hero: HeroState) =>
  heroPotions(state, hero).some((p) => p.potion.effect.kind === 'heal') || selfHealSpells(state, hero).length > 0

/**
 * Leaves gold and items of a hero on a square: a fallen hero's things, or a thrown weapon. They
 * join what the same hero already left there.
 */
export function dropOnSquare(state: GameState, drop: DroppedItems): GameState {
  if (drop.gold === 0 && drop.items.length === 0) return state
  const same = state.droppedItems.find((d) => d.heroId === drop.heroId && sameSquare(d.at, drop.at))
  const droppedItems = same
    ? state.droppedItems.map((d) => (d === same ? { ...d, gold: d.gold + drop.gold, items: [...d.items, ...drop.items] } : d))
    : [...state.droppedItems, drop]
  return { ...state, droppedItems }
}

/** The hero dies: their gold and items stay on their square for the other heroes. */
export function killHero(state: GameState, heroId: string): [GameState, GameEvent[]] {
  const hero = state.heroes.find((h) => h.id === heroId)!
  const heroes = state.heroes.map((h) => (h.id === heroId ? { ...h, body: 0, dead: true, gold: 0, items: [] } : h))
  const dead = dropOnSquare({ ...state, heroes }, { heroId, at: hero.position, gold: hero.gold, items: hero.items })
  return [dead, [{ type: 'heroDied', heroId }]]
}

/**
 * Takes body points from a hero. At 0 the hero dies, unless a healing potion or a self-healing
 * spell can still save them (First Light): then play waits on `pendingDeath`.
 */
export function woundHero(
  state: GameState,
  heroId: string,
  damage: number,
  resume: PendingDeath['resume'],
): [GameState, GameEvent[]] {
  const hero = state.heroes.find((h) => h.id === heroId)!
  const body = Math.max(0, hero.body - damage)
  const wounded: GameState = { ...state, heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, body } : h)) }
  if (body > 0) return [wounded, []]
  if (canBeSaved(wounded, { ...hero, body })) {
    return [{ ...wounded, pendingDeath: { heroId, resume } }, [{ type: 'heroDying', heroId }]]
  }
  return killHero(wounded, heroId)
}

export function acceptDeath(state: GameState): ActionResult {
  const dying = state.pendingDeath
  if (!dying) return fail('No hero is dying')
  const [dead, events] = killHero({ ...state, pendingDeath: null }, dying.heroId)
  return succeed(dead, events)
}

// ---------------------------------------------------------------------------
// Dropped items
// ---------------------------------------------------------------------------

/** Items left by dead heroes in the active hero's room, or in the corridor squares they can see. */
export function reachableDrops(state: GameState): DroppedItems[] {
  if (heroPhaseError(state)) return []
  const area = searchArea(state, activeHero(state))
  return state.droppedItems.filter((d) => area.squares.some((s) => sameSquare(s, d.at)))
}

/** Picking up a dead hero's gold and items is not an action. */
export function pickUp(state: GameState, fromHeroId: string): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  const drop = reachableDrops(state).find((d) => d.heroId === fromHeroId)
  if (!drop) return fail("The hero must be in the same room or corridor as the fallen hero's items")
  const hero = activeHero(state)
  const heroes = state.heroes.map((h) =>
    h.id === hero.id ? { ...h, gold: h.gold + drop.gold, items: [...h.items, ...drop.items] } : h,
  )
  const droppedItems = state.droppedItems.filter((d) => d !== drop)
  return succeed({ ...state, heroes, droppedItems }, [
    { type: 'itemsPickedUp', heroId: hero.id, fromHeroId, gold: drop.gold, items: drop.items },
  ])
}
