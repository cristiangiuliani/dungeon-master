import type { Coord } from './coords'
import type {
  NoteTrigger,
  ObjectiveGoal,
  Quest,
  QuestDoor,
  QuestFurniture,
  QuestMonster,
  QuestNote,
  QuestTrap,
  QuestTreasure,
} from './quest'

/** Marks a file as a quest exported by this app. */
export const QUEST_FILE_FORMAT = 'dungeon-master-quest'
export const QUEST_FILE_VERSION = 1

/** The text of a quest file: the quest with a small header, as JSON. */
export function questToFile(quest: Quest): string {
  return JSON.stringify({ format: QUEST_FILE_FORMAT, version: QUEST_FILE_VERSION, quest }, null, 2)
}

/** A file name for the quest, from its title. */
export function questFileName(quest: Quest): string {
  const slug = quest.title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'quest'}.quest.json`
}

export type QuestFileResult = { readonly ok: true; readonly quest: Quest } | { readonly ok: false; readonly reason: string }

/**
 * Reads a quest file. The file comes from outside the app, so every field is checked and only the
 * known ones are kept; whether the quest is playable is up to the editor's validation, as for any
 * draft. Old-style notes (with an anchor) are kept for upgradeQuest to convert.
 */
export function parseQuestFile(text: string): QuestFileResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'The file is not a quest file' }
  }
  if (!isRecord(data) || data.format !== QUEST_FILE_FORMAT) return { ok: false, reason: 'The file is not a quest file' }
  if (typeof data.version !== 'number' || data.version > QUEST_FILE_VERSION) {
    return { ok: false, reason: 'The quest was saved by a newer version of the app' }
  }
  try {
    return { ok: true, quest: readQuest(data.quest) }
  } catch (e) {
    return { ok: false, reason: e instanceof FileError ? `The quest file is damaged: ${e.message}` : 'The quest file is damaged' }
  }
}

class FileError extends Error {}

const MAX_TEXT = 20_000
const MAX_ITEMS = 1_000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function record(v: unknown, what: string): Record<string, unknown> {
  if (!isRecord(v)) throw new FileError(`${what} is missing`)
  return v
}

function str(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.length > MAX_TEXT) throw new FileError(`${what} is not valid text`)
  return v
}

const optStr = (v: unknown, what: string) => (v === undefined ? undefined : str(v, what))

function int(v: unknown, what: string, min = 0, max = 10_000): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new FileError(`${what} is not a valid number`)
  return v
}

function coord(v: unknown, what: string): Coord {
  const r = record(v, what)
  return { x: int(r.x, what, 0, 99), y: int(r.y, what, 0, 99) }
}

const optCoord = (v: unknown, what: string) => (v === undefined ? undefined : coord(v, what))

function list<T>(v: unknown, what: string, read: (item: unknown, what: string) => T, optional = false): T[] {
  if (v === undefined && optional) return []
  if (!Array.isArray(v) || v.length > MAX_ITEMS) throw new FileError(`${what} is not a valid list`)
  return v.map((item) => read(item, what))
}

/** Adds the optional fields that are present, so the quest carries no `undefined` keys. */
function withOptional<T extends object>(base: T, optional: Record<string, unknown>): T {
  const present = Object.entries(optional).filter(([, value]) => value !== undefined)
  return { ...base, ...Object.fromEntries(present) }
}

const readDoor = (v: unknown, what: string): QuestDoor => {
  const r = record(v, what)
  const door: QuestDoor = { id: str(r.id, what), a: coord(r.a, what), b: coord(r.b, what) }
  return r.secret === true ? { ...door, secret: true } : door
}

const readMonster = (v: unknown, what: string): QuestMonster => {
  const r = record(v, what)
  return withOptional({ id: str(r.id, what), type: str(r.type, what), at: coord(r.at, what) }, { tail: optCoord(r.tail, what) })
}

const readTrap = (v: unknown, what: string): QuestTrap => {
  const r = record(v, what)
  return withOptional({ id: str(r.id, what), type: str(r.type, what) }, { at: optCoord(r.at, what), furnitureId: optStr(r.furnitureId, what) })
}

const readFurniture = (v: unknown, what: string): QuestFurniture => {
  const r = record(v, what)
  return { id: str(r.id, what), type: str(r.type, what), at: coord(r.at, what), width: int(r.width, what, 1, 99), height: int(r.height, what, 1, 99) }
}

const readTreasure = (v: unknown, what: string): QuestTreasure => {
  const r = record(v, what)
  return withOptional(
    { id: str(r.id, what), room: str(r.room, what), description: str(r.description, what) },
    { gold: r.gold === undefined ? undefined : int(r.gold, what, 0, 1_000_000) },
  )
}

const NOTE_TRIGGERS: readonly NoteTrigger[] = ['seen', 'stepped', 'doorOpened', 'manual']

function readNote(v: unknown, what: string): QuestNote {
  const r = record(v, what)
  const note = { id: str(r.id, what), letter: str(r.letter, what), text: str(r.text, what) }
  // A note saved before letters on squares: kept as it is, upgradeQuest converts it.
  if (r.squares === undefined && isRecord(r.anchor)) return { ...note, anchor: readOldAnchor(r.anchor, what) } as unknown as QuestNote
  const shownWhen = r.shownWhen
  if (!NOTE_TRIGGERS.includes(shownWhen as NoteTrigger)) throw new FileError(`${what} has an unknown trigger`)
  return { ...note, squares: list(r.squares, what, coord), shownWhen: shownWhen as NoteTrigger }
}

function readOldAnchor(r: Record<string, unknown>, what: string) {
  switch (r.kind) {
    case 'room':
      return { kind: 'room', room: str(r.room, what) }
    case 'door':
      return { kind: 'door', doorId: str(r.doorId, what) }
    case 'squares':
      return { kind: 'squares', squares: list(r.squares, what, coord) }
    default:
      throw new FileError(`${what} has an unknown place`)
  }
}

function readGoal(v: unknown, what: string): ObjectiveGoal {
  const r = record(v, what)
  switch (r.kind) {
    case 'treasure':
      return { kind: 'treasure', treasureId: str(r.treasureId, what) }
    case 'monster':
      return { kind: 'monster', monsterId: str(r.monsterId, what) }
    case 'other':
      return { kind: 'other' }
    default:
      throw new FileError(`${what} is unknown`)
  }
}

function readRoomNames(v: unknown): Record<string, string> | undefined {
  if (v === undefined) return undefined
  const r = record(v, 'Room names')
  return Object.fromEntries(Object.entries(r).map(([room, name]) => [room, str(name, 'A room name')]))
}

function readQuest(v: unknown): Quest {
  const r = record(v, 'The quest')
  const objective = r.objective === undefined ? undefined : record(r.objective, 'The objective')
  const base: Quest = {
    id: str(r.id, 'The quest id'),
    title: str(r.title, 'The title'),
    stairs: coord(r.stairs, 'The stairs'),
    doors: list(r.doors, 'A door', readDoor),
    monsters: list(r.monsters, 'A monster', readMonster),
    traps: list(r.traps, 'A trap', readTrap),
    furniture: list(r.furniture, 'A piece of furniture', readFurniture),
    blocked: list(r.blocked, 'A rubble square', coord),
    treasures: list(r.treasures, 'A treasure', readTreasure),
    wanderingMonster: str(r.wanderingMonster, 'The wandering monster'),
  }
  return withOptional(base, {
    intro: optStr(r.intro, 'The introduction'),
    generalNotes: optStr(r.generalNotes, 'The general notes'),
    notes: r.notes === undefined ? undefined : list(r.notes, 'A note', readNote),
    objective: objective && { text: str(objective.text, 'The objective'), goal: readGoal(objective.goal, 'The objective goal') },
    rewardGold: r.rewardGold === undefined ? undefined : int(r.rewardGold, 'The reward', 0, 1_000_000),
    exit: optCoord(r.exit, 'The exit stairs'),
    roomNames: readRoomNames(r.roomNames),
    entranceDoor: optCoord(r.entranceDoor, 'The entrance door'),
    exitDoor: optCoord(r.exitDoor, 'The exit door'),
  })
}
