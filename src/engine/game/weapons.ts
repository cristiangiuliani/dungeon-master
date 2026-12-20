import { isAdjacent } from '../board/coords'
import { dropOnSquare, withoutOne } from './potions'
import { type ActionResult, fail, succeed } from './result'
import { canUseWeapon, heroClassStats, weaponNamed, type WeaponStats } from '../rules'
import { inLineOfFire } from './spells'
import {
  attackError,
  activeHero,
  type GameEvent,
  type GameState,
  type HeroState,
  hurtMonster,
  isDiagonal,
  isEdgeClosed,
  livingMonsters,
  monsterSquares,
  openCorner,
} from './state'

/** The hero's items that are weapons their class can use, one entry per name. */
export function heroWeapons(state: GameState, hero: HeroState): { item: string; weapon: WeaponStats }[] {
  const seen = new Set<string>()
  return hero.items.flatMap((item) => {
    const weapon = weaponNamed(state.setup.rules, item)
    if (!weapon || !canUseWeapon(weapon, hero.heroClass) || seen.has(item)) return []
    seen.add(item)
    return [{ item, weapon }]
  })
}

/** One way the active hero can attack a monster now. */
export interface AttackOption {
  readonly monsterId: string
  /** The weapon item used; undefined when the hero has no weapon for this attack (class dice). */
  readonly weapon?: string
  /** Attack dice before any pit penalty: the weapon's, or the class's without one. */
  readonly dice: number
  /** A ranged attack: from a distance, in line of fire. */
  readonly ranged: boolean
  /** A thrown weapon leaves the hero and lands on the monster's square. */
  readonly thrown: boolean
}

/**
 * Every attack the active hero can make: adjacent monsters (no wall in between) with any weapon
 * but a crossbow, or with the class dice when no such weapon is carried; monsters diagonally next
 * to the hero with a long weapon; monsters not adjacent (diagonal ones included) in line of fire
 * with a thrown or shooting weapon, at any distance (decided with the user).
 */
export function attackOptions(state: GameState): AttackOption[] {
  if (state.phase !== 'heroes') return []
  const hero = activeHero(state)
  const weapons = heroWeapons(state, hero)
  const melee = weapons.filter((w) => w.weapon.ranged !== 'shoots')
  const ranged = weapons.filter((w) => w.weapon.ranged)
  const classDice = heroClassStats(state.setup.rules, hero.heroClass).attack

  return livingMonsters(state)
    .filter((m) => state.revealedMonsters.has(m.id))
    .flatMap((m): AttackOption[] => {
      // A large monster can be attacked through any of its squares (decided with the user).
      const squares = monsterSquares(m)
      const adjacent = squares.filter((c) => isAdjacent(c, hero.position))
      if (adjacent.length > 0) {
        if (adjacent.every((c) => isEdgeClosed(state, c, hero.position))) return []
        if (melee.length === 0) return [{ monsterId: m.id, dice: classDice, ranged: false, thrown: false }]
        return melee.map((w) => ({ monsterId: m.id, weapon: w.item, dice: w.weapon.attack, ranged: false, thrown: false }))
      }
      const inReach = squares.some((c) => isDiagonal(c, hero.position) && openCorner(state, hero.position, c))
      const long = inReach ? melee.filter((w) => w.weapon.diagonal) : []
      const inFire = ranged.length > 0 && squares.some((c) => inLineOfFire(state, hero.position, c))
      const distant = inFire ? ranged.filter((w) => !long.includes(w)) : []
      return [
        ...long.map((w) => ({ monsterId: m.id, weapon: w.item, dice: w.weapon.attack, ranged: false, thrown: false })),
        ...distant.map((w) => ({
          monsterId: m.id,
          weapon: w.item,
          dice: w.weapon.attack,
          ranged: true,
          thrown: w.weapon.ranged === 'thrown',
        })),
      ]
    })
}

/**
 * Attacking is the hero's action; the damage is entered after the physical roll. With a Heroic Brew
 * the action is two attacks, on the same monster or on two, with any weapon.
 */
export function attack(state: GameState, monsterId: string, damage: number, weapon: string | undefined): ActionResult {
  const error = attackError(state)
  if (error) return fail(error)
  const options = attackOptions(state).filter((o) => o.monsterId === monsterId)
  if (options.length === 0) return fail('The hero cannot attack this monster')
  const option = options.find((o) => o.weapon === weapon)
  if (!option) return fail(weapon ? 'The hero cannot attack this monster with this weapon' : 'Choose the weapon to attack with')
  if (!Number.isInteger(damage) || damage < 0) return fail('Damage must be zero or a positive whole number')

  const monster = state.monsters.find((m) => m.id === monsterId)!
  const hero = activeHero(state)
  const { moved, twoAttacks } = state.heroTurn
  let next: GameState = { ...state, heroTurn: { moved, acted: true, ...(twoAttacks === 'ready' && { twoAttacks: 'second' }) } }
  if (option.thrown) {
    next = {
      ...next,
      heroes: next.heroes.map((h) => (h.id === hero.id ? { ...h, items: withoutOne(h.items, weapon!) } : h)),
    }
    next = dropOnSquare(next, { heroId: hero.id, at: monster.position, gold: 0, items: [weapon!] })
  }
  const [hurt, events] = hurtMonster(next, monsterId, damage)
  const thrown: GameEvent[] = option.thrown ? [{ type: 'weaponThrown', heroId: hero.id, item: weapon!, at: monster.position }] : []
  return succeed(hurt, [...events, ...thrown])
}

/** The class's starting weapon, by name, for the hero's items at the start of a quest. */
export function startingItems(state: Pick<GameState, 'setup'>, heroClass: string): string[] {
  const { rules } = state.setup
  const id = heroClassStats(rules, heroClass).startingWeapon
  const weapon = id ? rules.weapons?.find((w) => w.id === id) : undefined
  return weapon ? [weapon.name] : []
}
