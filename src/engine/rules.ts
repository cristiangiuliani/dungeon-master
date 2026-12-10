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
}

export interface TrapStats {
  readonly id: string
  readonly name: string
  /** What is left on the board once sprung: the trap stays (pit), becomes rubble (falling block) or is removed (spear). */
  readonly whenSprung: 'stays' | 'rubble' | 'removed'
}

export interface RulesPack {
  readonly heroClasses: readonly HeroClassStats[]
  readonly monsters: readonly MonsterStats[]
  readonly traps: readonly TrapStats[]
  /** Name of the equipment item that lets other heroes try to disarm traps. */
  readonly toolKitItem: string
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
