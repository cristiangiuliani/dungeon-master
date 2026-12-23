import { type Board, parseBoard } from '../board/board'
import { coord, damaged, FileError, fileSlug, int, isRecord, list, optBool, optStr, readFile, record, str, withOptional } from './fileRead'
import { type GameAction, type GameSetup, type Phase, replay } from '../game/game'
import { english, type Message, msg } from '../messages'
import { partyError } from '../party'
import { readQuest } from './questFile'
import { validateQuest } from '../quest/questValidation'
import type {
  HeroClassStats,
  MonsterStats,
  PotionEffect,
  PotionStats,
  RulesPack,
  SpellEffect,
  SpellStats,
  TrapStats,
  WeaponStats,
} from '../rules'
import type { HeroSetup } from '../game/state'

/** Marks a file as a saved game exported by this app. */
export const GAME_FILE_FORMAT = 'dungeon-master-game'
export const GAME_FILE_VERSION = 1

/** What a saved game file holds: the whole setup and the action log, as stored on the device. */
export interface GameFileContent {
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly createdAt: number
}

/** The board is written as its text layout (the area id of each square), the rest as it is. */
export function gameToFile({ setup, log, createdAt }: GameFileContent): string {
  const { board, ...rest } = setup
  const boardRows = board.areaIds.map((row) => row.join(''))
  return JSON.stringify(
    { format: GAME_FILE_FORMAT, version: GAME_FILE_VERSION, game: { setup: { ...rest, boardRows }, log, createdAt } },
    null,
    2,
  )
}

export const gameFileName = (setup: GameSetup, createdAt: number) =>
  `${fileSlug(setup.quest.title, 'game')}-${new Date(createdAt).toISOString().slice(0, 10)}.game.json`

export type GameFileResult =
  | { readonly ok: true; readonly game: GameFileContent; readonly summary: { readonly round: number; readonly phase: Phase } }
  | { readonly ok: false; readonly reason: Message }

/** What the app plays on: a game file must use this board and only furniture the app can draw. */
export interface GameFileExpectations {
  readonly board: Board
  readonly furniture: readonly { readonly id: string; readonly width: number; readonly height: number }[]
}

/**
 * Reads a saved game file. Every field is checked; the board must be the app's, the quest must
 * pass validation against the game's own rules pack and the party must be one the app could have
 * started. Then the whole log is replayed: a game the engine cannot replay is refused, as it could
 * not be resumed.
 */
export function parseGameFile(text: string, expected: GameFileExpectations): GameFileResult {
  const result = readFile(text, GAME_FILE_FORMAT, GAME_FILE_VERSION, 'saved game')
  if (!result.ok) return result
  let game: GameFileContent
  try {
    game = readGame(result.data.game)
  } catch (e) {
    return damaged(e, 'saved game')
  }
  const { setup } = game
  if (setup.board.areaIds.map((row) => row.join('')).join('\n') !== expected.board.areaIds.map((row) => row.join('')).join('\n')) {
    return { ok: false, reason: msg('gameOtherBoard') }
  }
  const types = { monsters: setup.rules.monsters, traps: setup.rules.traps, furniture: expected.furniture }
  const problem = validateQuest(setup.board, types, setup.quest)[0] ?? partyError(setup.quest, setup.heroes, setup.rules, { allowDuplicateClasses: true })
  if (problem) return { ok: false, reason: msg('damagedFile', { what: 'saved game', detail: english(problem) }) }
  try {
    const { state } = replay(game.setup, game.log)
    return { ok: true, game, summary: { round: state.round, phase: state.phase } }
  } catch {
    return { ok: false, reason: msg('gameCannotResume') }
  }
}

/** The latest time a JavaScript date can hold: later values cannot be written as a date. */
const LATEST_DATE = 8.64e15

function readGame(v: unknown): GameFileContent {
  const r = record(v, 'The game')
  const s = record(r.setup, 'The game setup')
  const rows = list(s.boardRows, 'The board', (row, what) => str(row, what))
  let board
  try {
    board = parseBoard(rows)
  } catch {
    throw new FileError('The board is not valid')
  }
  const setup: GameSetup = {
    board,
    quest: readQuest(s.quest),
    heroes: list(s.heroes, 'A hero', readHero),
    rules: readRules(s.rules),
    seed: int(s.seed, 'The seed', -(2 ** 31), 2 ** 32),
  }
  return { setup, log: list(r.log, 'An action', readAction), createdAt: int(r.createdAt, 'The date', 0, LATEST_DATE) }
}

function readHero(v: unknown, what: string): HeroSetup {
  const r = record(v, what)
  return withOptional(
    { id: str(r.id, what), name: str(r.name, what), heroClass: str(r.heroClass, what) },
    { portrait: optStr(r.portrait, what), spellElements: r.spellElements === undefined ? undefined : list(r.spellElements, what, str) },
  )
}

// ---------------------------------------------------------------------------
// Rules pack (a game keeps the one it started with)
// ---------------------------------------------------------------------------

function oneOf<T extends string>(v: unknown, values: readonly T[], what: string): T {
  if (!values.includes(v as T)) throw new FileError(`${what} is not valid`)
  return v as T
}

const optInt = (v: unknown, what: string, min = 0, max = 10_000) => (v === undefined ? undefined : int(v, what, min, max))

const readHeroClass = (v: unknown, what: string): HeroClassStats => {
  const r = record(v, what)
  return withOptional(
    {
      id: str(r.id, what),
      name: str(r.name, what),
      attack: int(r.attack, what),
      defend: int(r.defend, what),
      body: int(r.body, what),
      mind: int(r.mind, what),
    },
    {
      disarmsWithoutTools: optBool(r.disarmsWithoutTools, what),
      spellGroups: optInt(r.spellGroups, what),
      startingWeapon: optStr(r.startingWeapon, what),
      color: optStr(r.color, what),
    },
  )
}

const readMonsterType = (v: unknown, what: string): MonsterStats => {
  const r = record(v, what)
  return withOptional(
    {
      id: str(r.id, what),
      name: str(r.name, what),
      move: int(r.move, what),
      attack: int(r.attack, what),
      defend: int(r.defend, what),
      body: int(r.body, what),
      mind: int(r.mind, what),
    },
    { size: r.size === undefined ? undefined : int(r.size, what, 2, 2), abbreviation: optStr(r.abbreviation, what) },
  )
}

const readTrapType = (v: unknown, what: string): TrapStats => {
  const r = record(v, what)
  return withOptional(
    { id: str(r.id, what), name: str(r.name, what), whenSprung: oneOf(r.whenSprung, ['stays', 'rubble', 'removed'], what) },
    { effect: optStr(r.effect, what) },
  )
}

function readSpellEffect(v: unknown, what: string): SpellEffect {
  const r = record(v, what)
  const kind = oneOf(
    r.kind,
    ['heal', 'damage', 'genie', 'skipTurn', 'sleep', 'throughWalls', 'throughMonsters', 'reminder'] as const,
    what,
  )
  return kind === 'heal' ? { kind, body: int(r.body, what) } : { kind }
}

const readSpell = (v: unknown, what: string): SpellStats => {
  const r = record(v, what)
  return withOptional(
    { id: str(r.id, what), name: str(r.name, what), element: str(r.element, what), effect: readSpellEffect(r.effect, what) },
    { affectsMind: optBool(r.affectsMind, what), description: optStr(r.description, what) },
  )
}

const readPotion = (v: unknown, what: string): PotionStats => {
  const r = record(v, what)
  const effect: PotionEffect = { kind: oneOf(record(r.effect, what).kind, ['heal', 'twoAttacks', 'reminder'] as const, what) }
  return withOptional({ id: str(r.id, what), name: str(r.name, what), effect }, { description: optStr(r.description, what) })
}

const readWeapon = (v: unknown, what: string): WeaponStats => {
  const r = record(v, what)
  return withOptional(
    { id: str(r.id, what), name: str(r.name, what), attack: int(r.attack, what) },
    {
      ranged: r.ranged === undefined ? undefined : oneOf(r.ranged, ['thrown', 'shoots'] as const, what),
      diagonal: optBool(r.diagonal, what),
      notFor: r.notFor === undefined ? undefined : list(r.notFor, what, str),
    },
  )
}

function readRules(v: unknown): RulesPack {
  const r = record(v, 'The rules')
  return withOptional(
    {
      heroClasses: list(r.heroClasses, 'A hero class', readHeroClass),
      monsters: list(r.monsters, 'A monster type', readMonsterType),
      traps: list(r.traps, 'A trap type', readTrapType),
      toolKitItem: str(r.toolKitItem, 'The tool kit'),
    },
    {
      spells: r.spells === undefined ? undefined : list(r.spells, 'A spell', readSpell),
      spellElements: r.spellElements === undefined ? undefined : list(r.spellElements, 'A spell element', str),
      potions: r.potions === undefined ? undefined : list(r.potions, 'A potion', readPotion),
      weapons: r.weapons === undefined ? undefined : list(r.weapons, 'A weapon', readWeapon),
    },
  )
}

// ---------------------------------------------------------------------------
// Action log
// ---------------------------------------------------------------------------

/** Every action type: the record makes TypeScript list them all. */
const ACTION_TYPES: Record<GameAction['type'], true> = {
  startMovement: true,
  step: true,
  endMovement: true,
  openDoor: true,
  attack: true,
  searchTreasure: true,
  searchTraps: true,
  searchSecretDoors: true,
  disarmTrap: true,
  endTurn: true,
  resolveMonster: true,
  resolveTrap: true,
  castSpell: true,
  wakeRoll: true,
  drinkPotion: true,
  giveItem: true,
  givePotion: true,
  pickUp: true,
  acceptDeath: true,
  jump: true,
  confirmObjective: true,
  leaveDungeon: true,
  readNote: true,
  removeMonster: true,
}

/**
 * An action is checked for its type and for plain data only (text, whole numbers, true/false,
 * nested records and lists): replaying the log then checks it against the rules, as for any
 * action played on the device.
 */
function readAction(v: unknown, what: string): GameAction {
  const r = record(v, what)
  if (typeof r.type !== 'string' || !Object.hasOwn(ACTION_TYPES, r.type)) throw new FileError(`${what} is unknown`)
  return plainData(r, what, 0) as GameAction
}

function plainData(v: unknown, what: string, depth: number): unknown {
  if (depth > 5) throw new FileError(`${what} is not valid`)
  if (typeof v === 'string') return str(v, what)
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return int(v, what, -1_000_000, 1_000_000)
  if (Array.isArray(v)) return list(v, what, (item) => plainData(item, what, depth + 1))
  if (isRecord(v)) {
    // Coordinates keep their exact shape, the rest is copied field by field.
    if ('x' in v && 'y' in v && Object.keys(v).length === 2) return coord(v, what)
    return Object.fromEntries(Object.entries(v).map(([key, value]) => [key, plainData(value, what, depth + 1)]))
  }
  throw new FileError(`${what} is not valid`)
}
