import type { HeroClassStats, MonsterStats, RulesPack, TrapStats } from '../engine/rules'

/**
 * Default rules pack: base-game stats, prefilled for convenience.
 * They will become editable by the user (see DESIGN.md, module 5).
 */

export interface HeroClass extends HeroClassStats {
  readonly color: string
}

export interface MonsterType extends MonsterStats {
  /** Short label drawn on the map. */
  readonly abbreviation: string
}

export interface TrapType extends TrapStats {
  /** Reminder shown when the trap springs; the players apply it with the physical dice. */
  readonly effect: string
}

export interface FurnitureType {
  readonly id: string
  readonly name: string
  readonly width: number
  readonly height: number
}

export const HERO_CLASSES: readonly HeroClass[] = [
  { id: 'barbarian', name: 'Barbarian', color: '#c0392b', attack: 3, defend: 2, body: 8, mind: 2 },
  { id: 'dwarf', name: 'Dwarf', color: '#d68910', attack: 2, defend: 2, body: 7, mind: 3, disarmsWithoutTools: true },
  { id: 'elf', name: 'Elf', color: '#229954', attack: 2, defend: 2, body: 6, mind: 4 },
  { id: 'wizard', name: 'Wizard', color: '#2e86c1', attack: 1, defend: 2, body: 4, mind: 6 },
]

export const MONSTER_TYPES: readonly MonsterType[] = [
  { id: 'goblin', name: 'Goblin', abbreviation: 'Gb', move: 10, attack: 2, defend: 1, body: 1, mind: 1 },
  { id: 'orc', name: 'Orc', abbreviation: 'Or', move: 8, attack: 3, defend: 2, body: 1, mind: 2 },
  { id: 'fimir', name: 'Fimir', abbreviation: 'Fi', move: 6, attack: 3, defend: 3, body: 2, mind: 3 },
  { id: 'skeleton', name: 'Skeleton', abbreviation: 'Sk', move: 6, attack: 2, defend: 2, body: 1, mind: 0 },
  { id: 'zombie', name: 'Zombie', abbreviation: 'Zb', move: 5, attack: 2, defend: 3, body: 1, mind: 0 },
  { id: 'mummy', name: 'Mummy', abbreviation: 'Mu', move: 4, attack: 3, defend: 4, body: 2, mind: 0 },
  { id: 'chaosWarrior', name: 'Chaos Warrior', abbreviation: 'CW', move: 7, attack: 3, defend: 4, body: 3, mind: 3 },
  { id: 'gargoyle', name: 'Gargoyle', abbreviation: 'Ga', move: 6, attack: 4, defend: 5, body: 3, mind: 4 },
]

export const TRAP_TYPES: readonly TrapType[] = [
  { id: 'pit', name: 'Pit trap', whenSprung: 'stays', effect: 'The hero falls in and loses 1 body point.' },
  { id: 'spear', name: 'Spear trap', whenSprung: 'removed', effect: 'Roll 1 combat die: the hero loses 1 body point on a skull.' },
  {
    id: 'fallingBlock',
    name: 'Falling block',
    whenSprung: 'rubble',
    effect: 'Roll 3 combat dice: the hero loses 1 body point for each skull.',
  },
]

export const FURNITURE_TYPES: readonly FurnitureType[] = [
  { id: 'table', name: 'Table', width: 3, height: 2 },
  { id: 'chest', name: 'Treasure chest', width: 1, height: 1 },
  { id: 'bookcase', name: 'Bookcase', width: 3, height: 1 },
  { id: 'cupboard', name: 'Cupboard', width: 3, height: 1 },
  { id: 'throne', name: 'Throne', width: 1, height: 1 },
]

export const DEFAULT_RULES: RulesPack = {
  heroClasses: HERO_CLASSES,
  monsters: MONSTER_TYPES,
  traps: TRAP_TYPES,
  toolKitItem: 'Tool kit',
}

const byId = <T extends { id: string }>(list: readonly T[], id: string, kind: string): T => {
  const item = list.find((x) => x.id === id)
  if (!item) throw new Error(`Unknown ${kind}: ${id}`)
  return item
}

export const heroClass = (id: string) => byId(HERO_CLASSES, id, 'hero class')
export const monsterType = (id: string) => byId(MONSTER_TYPES, id, 'monster type')
export const trapType = (id: string) => byId(TRAP_TYPES, id, 'trap type')
export const furnitureType = (id: string) => byId(FURNITURE_TYPES, id, 'furniture type')
