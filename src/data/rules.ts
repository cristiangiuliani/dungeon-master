/**
 * Default rules pack: names and display data only, for now.
 * Stats will be added here and made editable by the user (see DESIGN.md, module 5).
 */

export interface HeroClass {
  readonly id: string
  readonly name: string
  readonly color: string
}

export interface MonsterType {
  readonly id: string
  readonly name: string
  /** Short label drawn on the map. */
  readonly abbreviation: string
}

export interface TrapType {
  readonly id: string
  readonly name: string
}

export interface FurnitureType {
  readonly id: string
  readonly name: string
  readonly width: number
  readonly height: number
}

export const HERO_CLASSES: readonly HeroClass[] = [
  { id: 'barbarian', name: 'Barbarian', color: '#c0392b' },
  { id: 'dwarf', name: 'Dwarf', color: '#d68910' },
  { id: 'elf', name: 'Elf', color: '#229954' },
  { id: 'wizard', name: 'Wizard', color: '#2e86c1' },
]

export const MONSTER_TYPES: readonly MonsterType[] = [
  { id: 'goblin', name: 'Goblin', abbreviation: 'Gb' },
  { id: 'orc', name: 'Orc', abbreviation: 'Or' },
  { id: 'skeleton', name: 'Skeleton', abbreviation: 'Sk' },
  { id: 'zombie', name: 'Zombie', abbreviation: 'Zb' },
  { id: 'mummy', name: 'Mummy', abbreviation: 'Mu' },
]

export const TRAP_TYPES: readonly TrapType[] = [
  { id: 'pit', name: 'Pit trap' },
  { id: 'spear', name: 'Spear trap' },
  { id: 'fallingBlock', name: 'Falling block' },
]

export const FURNITURE_TYPES: readonly FurnitureType[] = [
  { id: 'table', name: 'Table', width: 3, height: 2 },
  { id: 'chest', name: 'Treasure chest', width: 1, height: 1 },
  { id: 'bookcase', name: 'Bookcase', width: 3, height: 1 },
  { id: 'cupboard', name: 'Cupboard', width: 3, height: 1 },
  { id: 'throne', name: 'Throne', width: 1, height: 1 },
]

const byId = <T extends { id: string }>(list: readonly T[], id: string, kind: string): T => {
  const item = list.find((x) => x.id === id)
  if (!item) throw new Error(`Unknown ${kind}: ${id}`)
  return item
}

export const heroClass = (id: string) => byId(HERO_CLASSES, id, 'hero class')
export const monsterType = (id: string) => byId(MONSTER_TYPES, id, 'monster type')
export const trapType = (id: string) => byId(TRAP_TYPES, id, 'trap type')
export const furnitureType = (id: string) => byId(FURNITURE_TYPES, id, 'furniture type')
