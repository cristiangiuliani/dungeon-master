import { english, type Message } from './messages'
import { parseBoard } from './board/board'
import { applyAction, createGame, type GameAction, type GameSetup, type GameState, type HeroSetup } from './game/game'
import type { RulesPack } from './rules'
import type { Quest } from './quest/quest'

/**
 * Small test board (8×5):
 *   x 01234567
 * y0 ........
 * y1 ........
 * y2 .AAA..BB
 * y3 .AAA..BB
 * y4 ........
 */
export const TEST_BOARD = parseBoard(['........', '........', '.AAA..BB', '.AAA..BB', '........'])

export const emptyQuest = (overrides: Partial<Quest> = {}): Quest => ({
  id: 'test',
  title: 'Test',
  stairs: { x: 0, y: 0 },
  doors: [],
  monsters: [],
  traps: [],
  furniture: [],
  blocked: [],
  treasures: [],
  wanderingMonster: 'orc',
  ...overrides,
})

/** Simple stats for tests: heroes have 4 body points, monsters move 3 squares and have 1 body point. */
export const TEST_RULES: RulesPack = {
  heroClasses: [
    { id: 'hero', name: 'Hero', attack: 2, defend: 2, body: 4, mind: 2 },
    { id: 'dwarf', name: 'Dwarf', attack: 2, defend: 2, body: 4, mind: 2, disarmsWithoutTools: true },
    { id: 'mage', name: 'Mage', attack: 1, defend: 2, body: 4, mind: 4, spellGroups: 2 },
    { id: 'elf', name: 'Elf', attack: 2, defend: 2, body: 4, mind: 3, spellGroups: 1 },
    { id: 'rogue', name: 'Rogue', attack: 2, defend: 2, body: 4, mind: 2, startingWeapon: 'dagger' },
  ],
  monsters: [
    { id: 'orc', name: 'Orc', move: 3, attack: 3, defend: 2, body: 1, mind: 2 },
    { id: 'ogre', name: 'Ogre', move: 3, attack: 4, defend: 3, body: 3, mind: 1 },
    { id: 'dragon', name: 'Dragon', move: 6, attack: 5, defend: 5, body: 6, mind: 5, size: 2 },
    { id: 'skeleton', name: 'Skeleton', move: 3, attack: 2, defend: 2, body: 1, mind: 0 },
  ],
  traps: [
    { id: 'pit', name: 'Pit', whenSprung: 'stays' },
    { id: 'spear', name: 'Spear', whenSprung: 'removed' },
    { id: 'block', name: 'Falling block', whenSprung: 'rubble' },
  ],
  toolKitItem: 'Tool kit',
  spellElements: ['earth', 'fire', 'air'],
  spells: [
    { id: 'heal', name: 'Heal', element: 'earth', effect: { kind: 'heal', body: 3 } },
    { id: 'stoneSkin', name: 'Stone skin', element: 'earth', effect: { kind: 'reminder' } },
    { id: 'flame', name: 'Flame', element: 'fire', effect: { kind: 'damage' } },
    { id: 'genie', name: 'Genie', element: 'fire', effect: { kind: 'genie' } },
    { id: 'gust', name: 'Gust', element: 'air', effect: { kind: 'skipTurn' } },
    { id: 'sleep', name: 'Sleep', element: 'air', effect: { kind: 'sleep' }, affectsMind: true },
  ],
  potions: [
    { id: 'healing', name: 'Healing potion', effect: { kind: 'heal' } },
    { id: 'strength', name: 'Strength potion', effect: { kind: 'reminder' } },
    { id: 'brew', name: 'Brew', effect: { kind: 'twoAttacks' } },
  ],
  weapons: [
    { id: 'sword', name: 'Sword', attack: 3 },
    { id: 'dagger', name: 'Dagger', attack: 1, ranged: 'thrown' },
    { id: 'crossbow', name: 'Crossbow', attack: 3, ranged: 'shoots' },
    { id: 'staff', name: 'Staff', attack: 1, diagonal: true },
    { id: 'axe', name: 'Axe', attack: 4, notFor: ['mage'] },
  ],
}

export const heroes = (count: number): HeroSetup[] =>
  ['h1', 'h2', 'h3', 'h4'].slice(0, count).map((id) => ({ id, name: id, heroClass: 'hero' }))

export const setupWith = (quest: Partial<Quest> = {}, heroCount = 1): GameSetup => ({
  board: TEST_BOARD,
  quest: emptyQuest(quest),
  heroes: heroes(heroCount),
  rules: TEST_RULES,
  seed: 42,
})

/** Applies actions in order, failing the test on the first invalid one. */
export function play(setup: GameSetup, actions: GameAction[]): GameState {
  let { state } = createGame(setup)
  for (const action of actions) {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`${action.type} failed: ${result.reason}`)
    state = result.state
  }
  return state
}

export const steps = (...coords: [number, number][]): GameAction[] =>
  coords.map(([x, y]) => ({ type: 'step', to: { x, y } }))

/** A refused result with its reason in English, for tests that compare the sentence. */
export const inEnglish = <T extends { readonly ok: boolean }>(result: T) =>
  'reason' in result && typeof result.reason === 'object' && result.reason !== null ? { ...result, reason: english(result.reason as Message) } : result
