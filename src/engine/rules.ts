/** Stats the engine needs from the rules pack. Display data (names, colours) lives in src/data. */

export interface HeroClassStats {
  readonly id: string
  readonly name: string
  readonly attack: number
  readonly defend: number
  readonly body: number
  readonly mind: number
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

export interface RulesPack {
  readonly heroClasses: readonly HeroClassStats[]
  readonly monsters: readonly MonsterStats[]
}

export function heroClassStats(rules: RulesPack, id: string): HeroClassStats {
  const stats = rules.heroClasses.find((c) => c.id === id)
  if (!stats) throw new Error(`Unknown hero class: ${id}`)
  return stats
}

export function monsterStats(rules: RulesPack, id: string): MonsterStats {
  const stats = rules.monsters.find((m) => m.id === id)
  if (!stats) throw new Error(`Unknown monster type: ${id}`)
  return stats
}
