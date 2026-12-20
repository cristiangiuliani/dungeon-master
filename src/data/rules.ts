import type { HeroClassStats, MonsterStats, PotionStats, RulesPack, SpellStats, TrapStats, WeaponStats } from '../engine/rules'
import type { QuestTypes } from '../engine/quest/questValidation'

/**
 * Default rules pack: base-game stats, prefilled for convenience.
 * They will become editable by the user (see docs/heroes-and-rules-pack.md).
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

export interface SpellType extends SpellStats {
  /** Reminder of the effect, shown when choosing and casting the spell. */
  readonly description: string
}

export interface PotionType extends PotionStats {
  /** Reminder of the effect, shown when drinking the potion. */
  readonly description: string
}

export interface FurnitureType {
  readonly id: string
  readonly name: string
  readonly width: number
  readonly height: number
}

export const HERO_CLASSES: readonly HeroClass[] = [
  { id: 'barbarian', name: 'Barbarian', color: '#c0392b', attack: 3, defend: 2, body: 8, mind: 2, startingWeapon: 'broadsword' },
  {
    id: 'dwarf',
    name: 'Dwarf',
    color: '#d68910',
    attack: 2,
    defend: 2,
    body: 7,
    mind: 3,
    disarmsWithoutTools: true,
    startingWeapon: 'handaxe',
  },
  { id: 'elf', name: 'Elf', color: '#229954', attack: 2, defend: 2, body: 6, mind: 4, spellGroups: 1, startingWeapon: 'shortsword' },
  { id: 'wizard', name: 'Wizard', color: '#2e86c1', attack: 1, defend: 2, body: 4, mind: 6, spellGroups: 3, startingWeapon: 'dagger' },
]

export const MONSTER_TYPES: readonly MonsterType[] = [
  { id: 'goblin', name: 'Goblin', abbreviation: 'Gb', move: 10, attack: 2, defend: 1, body: 1, mind: 1 },
  { id: 'orc', name: 'Orc', abbreviation: 'Or', move: 8, attack: 3, defend: 2, body: 1, mind: 2 },
  // The ids fimir and chaosWarrior stay as they were so saved games and quests still load;
  // First Light calls these monsters Abomination and Dread Warrior.
  { id: 'fimir', name: 'Abomination', abbreviation: 'Ab', move: 6, attack: 3, defend: 3, body: 2, mind: 3 },
  { id: 'skeleton', name: 'Skeleton', abbreviation: 'Sk', move: 6, attack: 2, defend: 2, body: 1, mind: 0 },
  { id: 'zombie', name: 'Zombie', abbreviation: 'Zb', move: 5, attack: 2, defend: 3, body: 1, mind: 0 },
  { id: 'mummy', name: 'Mummy', abbreviation: 'Mu', move: 4, attack: 3, defend: 4, body: 2, mind: 0 },
  { id: 'chaosWarrior', name: 'Dread Warrior', abbreviation: 'DW', move: 7, attack: 3, defend: 4, body: 3, mind: 3 },
  { id: 'gargoyle', name: 'Gargoyle', abbreviation: 'Ga', move: 6, attack: 4, defend: 5, body: 3, mind: 4 },
  // Provisional stats, to be checked against the First Light cards (docs/heroes-and-rules-pack.md).
  { id: 'dreadSorcerer', name: 'Dread Sorcerer', abbreviation: 'DS', move: 8, attack: 3, defend: 3, body: 3, mind: 5 },
  { id: 'dragon', name: 'Dragon', abbreviation: 'Dr', move: 6, attack: 5, defend: 5, body: 6, mind: 5, size: 2 },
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

/** Suggested order: the Elf takes Earth, the Wizard Fire, Water and Air (as for a first quest). */
export const SPELL_ELEMENTS = ['earth', 'fire', 'water', 'air'] as const

// Values to check against the cards (docs/rules/combat-and-spells.md, "Spell").
export const SPELLS: readonly SpellType[] = [
  { id: 'healBody', name: 'Heal Body', element: 'earth', effect: { kind: 'heal', body: 4 }, description: 'Up to 4 body points back.' },
  {
    id: 'rockSkin',
    name: 'Rock Skin',
    element: 'earth',
    effect: { kind: 'reminder' },
    description: 'One extra combat die to defend, until the hero is wounded.',
  },
  {
    id: 'passThroughRock',
    name: 'Pass Through Rock',
    element: 'earth',
    effect: { kind: 'throughWalls' },
    description: 'In their next movement the hero may move through walls, closed doors and rubble, without stopping on rubble.',
  },
  {
    id: 'waterOfHealing',
    name: 'Water of Healing',
    element: 'water',
    effect: { kind: 'heal', body: 4 },
    description: 'Up to 4 body points back.',
  },
  {
    id: 'sleep',
    name: 'Sleep',
    element: 'water',
    effect: { kind: 'sleep' },
    affectsMind: true,
    description: 'The monster sleeps and misses its turns. Each turn it rolls one die per mind point: a 6 wakes it.',
  },
  {
    id: 'veilOfMist',
    name: 'Veil of Mist',
    element: 'water',
    effect: { kind: 'throughMonsters' },
    description: "In their next movement the hero may move through monsters' squares, without stopping on them.",
  },
  {
    id: 'ballOfFlame',
    name: 'Ball of Flame',
    element: 'fire',
    effect: { kind: 'damage' },
    description: '2 body points of damage: the monster rolls 2 dice, each 5 or 6 saves 1.',
  },
  {
    id: 'fireOfWrath',
    name: 'Fire of Wrath',
    element: 'fire',
    effect: { kind: 'damage' },
    description: '1 body point of damage: the monster rolls 1 die, a 5 or 6 saves it.',
  },
  {
    id: 'courage',
    name: 'Courage',
    element: 'fire',
    effect: { kind: 'reminder' },
    description: '2 extra combat dice in the next attack.',
  },
  {
    id: 'genie',
    name: 'Genie',
    element: 'air',
    effect: { kind: 'genie' },
    description: 'Opens a door, or attacks a monster with 5 combat dice.',
  },
  {
    id: 'swiftWind',
    name: 'Swift Wind',
    element: 'air',
    effect: { kind: 'reminder' },
    description: 'Twice the movement dice in the next movement.',
  },
  { id: 'tempest', name: 'Tempest', element: 'air', effect: { kind: 'skipTurn' }, description: 'The monster misses its next turn.' },
]

// Paraphrased from the treasure deck; a found item with one of these names can be drunk.
export const POTIONS: readonly PotionType[] = [
  {
    id: 'healing',
    name: 'Potion of Healing',
    effect: { kind: 'heal' },
    description: 'Roll 1 die: that many body points back, up to the starting total.',
  },
  {
    id: 'strength',
    name: 'Potion of Strength',
    effect: { kind: 'reminder' },
    description: '2 extra combat dice in the next attack.',
  },
  {
    id: 'defense',
    name: 'Potion of Defense',
    effect: { kind: 'reminder' },
    description: '2 extra combat dice in the next defense.',
  },
  {
    id: 'heroicBrew',
    name: 'Heroic Brew',
    effect: { kind: 'twoAttacks' },
    description: 'Drink it before attacking: two attacks instead of one this turn.',
  },
]

// First Light gives the starting weapons; dice and ranged use of the others come from the original
// game and are to be checked against the cards, like the weapons the Wizard may not use (docs/rules/combat-and-spells.md, "Weapons").
export const WEAPONS: readonly WeaponStats[] = [
  { id: 'broadsword', name: 'Broadsword', attack: 3 },
  { id: 'shortsword', name: 'Shortsword', attack: 2, notFor: ['wizard'] },
  { id: 'handaxe', name: 'Handaxe', attack: 2, ranged: 'thrown' },
  { id: 'dagger', name: 'Dagger', attack: 1, ranged: 'thrown' },
  { id: 'crossbow', name: 'Crossbow', attack: 3, ranged: 'shoots' },
  { id: 'longsword', name: 'Longsword', attack: 3, diagonal: true },
  { id: 'battleaxe', name: 'Battleaxe', attack: 4, notFor: ['wizard'] },
  { id: 'staff', name: 'Staff', attack: 1, diagonal: true },
  { id: 'spear', name: 'Spear', attack: 2, diagonal: true },
]

// Footprints from the original game, to be checked against the First Light pieces.
export const FURNITURE_TYPES: readonly FurnitureType[] = [
  { id: 'table', name: 'Table', width: 3, height: 2 },
  { id: 'chest', name: 'Treasure chest', width: 1, height: 1 },
  { id: 'bookcase', name: 'Bookcase', width: 3, height: 1 },
  { id: 'cupboard', name: 'Cupboard', width: 3, height: 1 },
  { id: 'throne', name: 'Throne', width: 1, height: 1 },
  { id: 'alchemistBench', name: "Alchemist's bench", width: 3, height: 2 },
  { id: 'sorcererTable', name: "Sorcerer's table", width: 3, height: 2 },
  { id: 'tomb', name: 'Tomb', width: 3, height: 2 },
  { id: 'rack', name: 'Rack', width: 3, height: 2 },
  { id: 'fireplace', name: 'Fireplace', width: 3, height: 1 },
  { id: 'weaponsRack', name: 'Weapons rack', width: 3, height: 1 },
]

export const DEFAULT_RULES: RulesPack = {
  heroClasses: HERO_CLASSES,
  monsters: MONSTER_TYPES,
  traps: TRAP_TYPES,
  toolKitItem: 'Tool kit',
  spells: SPELLS,
  spellElements: SPELL_ELEMENTS,
  potions: POTIONS,
  weapons: WEAPONS,
}

// Lookups for display (names, colours, map labels, reminders). They never throw: a type the app does
// not know (from an old or hand-edited file) shows under its id instead of breaking the screen.
// Imports refuse such types (validateQuest, parseGameFile), so this is a last line of defence.
const byId = <T extends { id: string }>(list: readonly T[], id: string, unknown: (id: string) => T): T =>
  list.find((x) => x.id === id) ?? unknown(id)

const UNKNOWN_STATS = { attack: 0, defend: 0, body: 0, mind: 0 }

export const heroClass = (id: string) => byId<HeroClass>(HERO_CLASSES, id, (id) => ({ id, name: id, color: '#888888', ...UNKNOWN_STATS }))
export const monsterType = (id: string) =>
  byId<MonsterType>(MONSTER_TYPES, id, (id) => ({ id, name: id, abbreviation: '?', move: 0, ...UNKNOWN_STATS }))
export const trapType = (id: string) => byId<TrapType>(TRAP_TYPES, id, (id) => ({ id, name: id, whenSprung: 'stays', effect: '' }))
export const spellType = (id: string) =>
  byId<SpellType>(SPELLS, id, (id) => ({ id, name: id, element: '', effect: { kind: 'reminder' }, description: '' }))
export const potionType = (id: string) => byId<PotionType>(POTIONS, id, (id) => ({ id, name: id, effect: { kind: 'reminder' }, description: '' }))
export const elementName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1)
export const furnitureType = (id: string) => byId<FurnitureType>(FURNITURE_TYPES, id, (id) => ({ id, name: id, width: 1, height: 1 }))

/** The types a quest made for the default rules pack may use (see validateQuest). */
export const QUEST_TYPES: QuestTypes = {
  monsters: MONSTER_TYPES,
  traps: TRAP_TYPES,
  furniture: FURNITURE_TYPES,
  items: [...POTIONS, ...WEAPONS, { name: DEFAULT_RULES.toolKitItem }],
}
