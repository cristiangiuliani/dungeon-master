/** Stats the engine needs from the rules pack. Display data (names, colours) lives in src/data. */

export interface HeroClassStats {
  readonly id: string
  readonly name: string
  readonly attack: number
  readonly defend: number
  readonly body: number
  readonly mind: number
  /** Disarms known traps without a tool kit, failing only on a black shield (the Dwarf in the base game). */
  readonly disarmsWithoutTools?: boolean
  /** Spell elements this class casts from, chosen before each quest (Elf 1, Wizard 3). */
  readonly spellGroups?: number
  /** Id of the weapon the hero starts each quest with; `attack` is its dice. */
  readonly startingWeapon?: string
}

export interface MonsterStats {
  readonly id: string
  readonly name: string
  /** Squares moved per turn. */
  readonly move: number
  readonly attack: number
  readonly defend: number
  readonly body: number
  readonly mind: number
  /** A large monster (the dragon) stands on two squares in a line. */
  readonly size?: 2
}

export interface TrapStats {
  readonly id: string
  readonly name: string
  /** What is left on the board once sprung: the trap stays (pit), becomes rubble (falling block) or is removed (spear). */
  readonly whenSprung: 'stays' | 'rubble' | 'removed'
}

/**
 * What casting a spell does in the app. The dice stay physical: damage is entered by the players.
 * - heal: one hero in line of fire (the caster included) gets back up to `body` points;
 * - damage: one monster takes the damage entered;
 * - genie: opens a door, or attacks a monster (damage entered);
 * - skipTurn: one monster misses its next turn;
 * - sleep: one monster misses its turns until a wake roll succeeds;
 * - throughWalls: in their next movement one hero may cross walls, closed doors and rubble (not stopping on rubble);
 * - throughMonsters: in their next movement one hero may cross monsters' squares (not stopping there);
 * - reminder: one hero gets an effect the players keep track of (see the spell's description).
 */
export type SpellEffect =
  | { readonly kind: 'heal'; readonly body: number }
  | { readonly kind: 'damage' }
  | { readonly kind: 'genie' }
  | { readonly kind: 'skipTurn' }
  | { readonly kind: 'sleep' }
  | { readonly kind: 'throughWalls' }
  | { readonly kind: 'throughMonsters' }
  | { readonly kind: 'reminder' }

export interface SpellStats {
  readonly id: string
  readonly name: string
  readonly element: string
  readonly effect: SpellEffect
  /** Works on the target's mind points (Sleep): monsters with no mind points cannot be targeted. */
  readonly affectsMind?: boolean
}

/**
 * What drinking a potion does in the app:
 * - heal: the players roll with the physical dice and enter the body points healed (capped at the class maximum);
 * - twoAttacks: the hero's attack this turn is two attacks (Heroic Brew);
 * - reminder: an effect the players keep track of (see the potion's description).
 */
export type PotionEffect = { readonly kind: 'heal' } | { readonly kind: 'twoAttacks' } | { readonly kind: 'reminder' }

/** A potion, recognised among a hero's items by its name. */
export interface PotionStats {
  readonly id: string
  readonly name: string
  readonly effect: PotionEffect
}

/**
 * A weapon, recognised among a hero's items by its name. Its `attack` dice replace the class's.
 * - thrown: also attacks a monster in line of fire at any distance; the weapon then lands on the
 *   monster's square, where it can be picked up again;
 * - shoots: attacks only monsters in line of fire that are not adjacent, and is kept (crossbow).
 * A `diagonal` weapon (long weapons) also attacks a monster diagonally next to the hero.
 * Classes in `notFor` (hero class ids) may carry it and hand it over, but not attack with it.
 */
export interface WeaponStats {
  readonly id: string
  readonly name: string
  readonly attack: number
  readonly ranged?: 'thrown' | 'shoots'
  readonly diagonal?: boolean
  readonly notFor?: readonly string[]
}

export const canUseWeapon = (weapon: WeaponStats, heroClass: string): boolean => !weapon.notFor?.includes(heroClass)

export interface RulesPack {
  readonly heroClasses: readonly HeroClassStats[]
  readonly monsters: readonly MonsterStats[]
  readonly traps: readonly TrapStats[]
  /** Name of the equipment item that lets other heroes try to disarm traps. */
  readonly toolKitItem: string
  /** Missing in games saved before spells existed: no spells there. */
  readonly spells?: readonly SpellStats[]
  /** Spell elements in the order they are suggested to casters, fewest groups first. */
  readonly spellElements?: readonly string[]
  /** Missing in games saved before potions existed: no item is a potion there. */
  readonly potions?: readonly PotionStats[]
  /** Missing in games saved before weapons existed: heroes attack adjacent monsters with their class dice. */
  readonly weapons?: readonly WeaponStats[]
}

export function heroClassStats(rules: RulesPack, id: string): HeroClassStats {
  const stats = rules.heroClasses.find((c) => c.id === id)
  if (!stats) throw new Error(`Unknown hero class: ${id}`)
  return stats
}

export function trapStats(rules: RulesPack, id: string): TrapStats {
  const stats = rules.traps.find((t) => t.id === id)
  if (!stats) throw new Error(`Unknown trap type: ${id}`)
  return stats
}

export function monsterStats(rules: RulesPack, id: string): MonsterStats {
  const stats = rules.monsters.find((m) => m.id === id)
  if (!stats) throw new Error(`Unknown monster type: ${id}`)
  return stats
}

/** The potion an item is, matched by name (case and spaces ignored), if any. */
export function potionNamed(rules: RulesPack, item: string): PotionStats | undefined {
  const name = item.trim().toLowerCase()
  return rules.potions?.find((p) => p.name.toLowerCase() === name)
}

/** The weapon an item is, matched by name (case and spaces ignored), if any. */
export function weaponNamed(rules: RulesPack, item: string): WeaponStats | undefined {
  const name = item.trim().toLowerCase()
  return rules.weapons?.find((w) => w.name.toLowerCase() === name)
}
