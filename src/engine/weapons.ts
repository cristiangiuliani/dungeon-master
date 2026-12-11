import { hasBoardWall } from './board'
import { type Coord, isAdjacent } from './coords'
import { dropOnSquare, withoutOne } from './potions'
import { type ActionResult, fail, succeed } from './result'
import { heroClassStats, weaponNamed, type WeaponStats } from './rules'
import { inLineOfFire } from './spells'
import { actionError, activeHero, type GameEvent, type GameState, type HeroState, hurtMonster, isEdgeClosed, livingMonsters } from './state'

/** The hero's items that are weapons, one entry per name. */
export function heroWeapons(state: GameState, hero: HeroState): { item: string; weapon: WeaponStats }[] {
  const seen = new Set<string>()
  return hero.items.flatMap((item) => {
    const weapon = weaponNamed(state.setup.rules, item)
    if (!weapon || seen.has(item)) return []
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

const isDiagonal = (a: Coord, b: Coord) => Math.abs(a.x - b.x) === 1 && Math.abs(a.y - b.y) === 1

/**
 * A diagonal attack passes the corner the two squares share: no wall (doors included, open or
 * closed) may touch it, on either side (decided with the user). Figures there do not block it.
 */
function openCorner(state: GameState, a: Coord, b: Coord): boolean {
  const { board } = state.setup
  const sideA = { x: b.x, y: a.y }
  const sideB = { x: a.x, y: b.y }
  return ![
    [a, sideA],
    [sideA, b],
    [a, sideB],
    [sideB, b],
  ].some(([p, q]) => hasBoardWall(board, p, q))
}

/**
 * Every attack the active hero can make: adjacent monsters (no wall in between) with any weapon
 * but a crossbow, or with the class dice when no such weapon is carried; monsters diagonally next
 * to the hero with a long weapon; monsters further away in line of fire with a thrown or shooting
 * weapon, at any distance (decided with the user).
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
      if (isAdjacent(m.position, hero.position)) {
        if (isEdgeClosed(state, m.position, hero.position)) return []
        if (melee.length === 0) return [{ monsterId: m.id, dice: classDice, ranged: false, thrown: false }]
        return melee.map((w) => ({ monsterId: m.id, weapon: w.item, dice: w.weapon.attack, ranged: false, thrown: false }))
      }
      if (isDiagonal(m.position, hero.position)) {
        if (!openCorner(state, hero.position, m.position)) return []
        return melee
          .filter((w) => w.weapon.diagonal)
          .map((w) => ({ monsterId: m.id, weapon: w.item, dice: w.weapon.attack, ranged: false, thrown: false }))
      }
      if (ranged.length === 0 || !inLineOfFire(state, hero.position, m.position)) return []
      return ranged.map((w) => ({
        monsterId: m.id,
        weapon: w.item,
        dice: w.weapon.attack,
        ranged: true,
        thrown: w.weapon.ranged === 'thrown',
      }))
    })
}

/** Attacking is the hero's action; the damage is entered after the physical roll. */
export function attack(state: GameState, monsterId: string, damage: number, weapon: string | undefined): ActionResult {
  const error = actionError(state)
  if (error) return fail(error)
  const options = attackOptions(state).filter((o) => o.monsterId === monsterId)
  if (options.length === 0) return fail('The hero cannot attack this monster')
  const option = options.find((o) => o.weapon === weapon)
  if (!option) return fail(weapon ? 'The hero cannot attack this monster with this weapon' : 'Choose the weapon to attack with')
  if (!Number.isInteger(damage) || damage < 0) return fail('Damage must be zero or a positive whole number')

  const monster = state.monsters.find((m) => m.id === monsterId)!
  const hero = activeHero(state)
  let next: GameState = { ...state, heroTurn: { ...state.heroTurn, acted: true } }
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
