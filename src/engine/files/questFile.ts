import type { Message } from '../messages'
import { coord, damaged, FileError, fileSlug, int, isRecord, list, optCoord, optStr, readFile, record, str, withOptional } from './fileRead'
import { readDraft } from '../quest/questDraft'
import { languageOf } from '../quest/languages'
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
} from '../quest/quest'

/** Marks a file as a quest exported by this app. */
export const QUEST_FILE_FORMAT = 'dungeon-master-quest'
export const QUEST_FILE_VERSION = 1

/** The text of a quest file: the quest with a small header, as JSON. */
export function questToFile(quest: Quest): string {
  return JSON.stringify({ format: QUEST_FILE_FORMAT, version: QUEST_FILE_VERSION, quest }, null, 2)
}

/** A file name for the quest, from its title. */
export const questFileName = (quest: Quest) => `${fileSlug(quest.title, 'quest')}.quest.json`

export type QuestFileResult = { readonly ok: true; readonly quest: Quest } | { readonly ok: false; readonly reason: Message }

/**
 * Reads a quest file. The file comes from outside the app, so every field is checked and only the
 * known ones are kept; whether the quest is playable is up to the editor's validation, as for any
 * draft. Old-style notes (with an anchor) are kept for upgradeQuest to convert.
 */
export function parseQuestFile(text: string): QuestFileResult {
  const result = readFile(text, QUEST_FILE_FORMAT, QUEST_FILE_VERSION, 'quest')
  if (!result.ok) return result
  try {
    return { ok: true, quest: readQuest(result.data.quest) }
  } catch (e) {
    return damaged(e, 'quest')
  }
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

export function readQuest(v: unknown): Quest {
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
    // A language this version does not know is left out: the quest still plays, without its flag.
    language: typeof r.language === 'string' ? languageOf(r.language) : undefined,
    description: optStr(r.description, 'The short description'),
    intro: optStr(r.intro, 'The introduction'),
    generalNotes: optStr(r.generalNotes, 'The general notes'),
    notes: r.notes === undefined ? undefined : list(r.notes, 'A note', readNote),
    objective: objective && { text: str(objective.text, 'The objective'), goal: readGoal(objective.goal, 'The objective goal') },
    rewardGold: r.rewardGold === undefined ? undefined : int(r.rewardGold, 'The reward', 0, 1_000_000),
    exit: optCoord(r.exit, 'The exit stairs'),
    roomNames: readRoomNames(r.roomNames),
    entranceDoor: optCoord(r.entranceDoor, 'The entrance door'),
    exitDoor: optCoord(r.exitDoor, 'The exit door'),
    draft: r.draft === undefined ? undefined : readDraft(r.draft),
  })
}
