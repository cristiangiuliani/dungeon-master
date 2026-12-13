import { areaIdAt, type Board, hasBoardWall, isOnBoard } from './board'
import { type Coord, edgeKey, isAdjacent, sameSquare } from './coords'
import {
  edgeSide,
  furnitureSquares,
  nextNoteLetter,
  type Quest,
  type QuestFurniture,
  type QuestNote,
  type QuestObjective,
  squaresOf2x2,
  stairsSquares,
} from './quest'

/**
 * Pure edits for the quest editor. Each one returns the changed quest, or the reason it cannot
 * be done; the editor shows the reason and keeps the quest as it was.
 */
export type EditResult = { readonly ok: true; readonly quest: Quest } | { readonly ok: false; readonly reason: string }

const done = (quest: Quest): EditResult => ({ ok: true, quest })
const refuse = (reason: string): EditResult => ({ ok: false, reason })

export function newQuest(id: string, title: string, wanderingMonster: string): Quest {
  return {
    id,
    title,
    stairs: { x: 12, y: 8 },
    doors: [],
    monsters: [],
    traps: [],
    furniture: [],
    blocked: [],
    treasures: [],
    wanderingMonster,
  }
}

/** A copy with a new id and title: games and quests never share ids. */
export const copyQuest = (quest: Quest, id: string, title: string): Quest => ({ ...quest, id, title })

/**
 * A title for a new quest (created, duplicated or imported) that no other quest has: the title
 * itself if free, else "Title (copy)", then "Title (copy 2)", "(copy 3)"… Titles are compared
 * ignoring case and spaces at the ends; a copy of a copy counts from the original title.
 */
export function uniqueQuestTitle(title: string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => t.trim().toLowerCase()))
  const free = (t: string) => !used.has(t.trim().toLowerCase())
  if (free(title)) return title
  const base = title.trim().replace(/ \(copy(?: \d+)?\)$/i, '')
  for (let n = 1; ; n++) {
    const candidate = `${base} (copy${n === 1 ? '' : ` ${n}`})`
    if (free(candidate)) return candidate
  }
}

/** The next free id with this prefix (`monster-1`, `monster-2`…). */
function nextId(quest: Quest, prefix: string): string {
  const ids = new Set<string>([
    ...quest.doors.map((d) => d.id),
    ...quest.monsters.map((m) => m.id),
    ...quest.traps.map((t) => t.id),
    ...quest.furniture.map((f) => f.id),
    ...quest.treasures.map((t) => t.id),
    ...(quest.notes ?? []).map((n) => n.id),
  ])
  let n = 1
  while (ids.has(`${prefix}-${n}`)) n++
  return `${prefix}-${n}`
}

const onStairs = (quest: Quest, c: Coord) => stairsSquares(quest).some((s) => sameSquare(s, c))
const onExit = (quest: Quest, c: Coord) =>
  (!!quest.exit && squaresOf2x2(quest.exit).some((s) => sameSquare(s, c))) || (!!quest.exitDoor && sameSquare(quest.exitDoor, c))
const onEntranceDoor = (quest: Quest, c: Coord) => !!quest.entranceDoor && sameSquare(quest.entranceDoor, c)
export const furnitureAt = (quest: Quest, c: Coord): QuestFurniture | undefined =>
  quest.furniture.find((f) => furnitureSquares(f).some((s) => sameSquare(s, c)))
const monsterAt = (quest: Quest, c: Coord) =>
  quest.monsters.find((m) => sameSquare(m.at, c) || (!!m.tail && sameSquare(m.tail, c)))
const rubbleAt = (quest: Quest, c: Coord) => quest.blocked.some((b) => sameSquare(b, c))
const floorTrapAt = (quest: Quest, c: Coord) => quest.traps.find((t) => t.at && sameSquare(t.at, c))

/** What already stands on a square, for figures, furniture and rubble (traps lie under monsters). */
function occupant(quest: Quest, c: Coord): string | null {
  if (onStairs(quest, c)) return 'the stairs'
  if (onEntranceDoor(quest, c)) return 'the entrance'
  if (onExit(quest, c)) return 'the exit'
  if (monsterAt(quest, c)) return 'a monster'
  if (furnitureAt(quest, c)) return 'furniture'
  if (rubbleAt(quest, c)) return 'rubble'
  return null
}

/** A monster on `at`; a large one (the dragon) also takes `tail`, the next square in line. */
export function placeMonster(board: Board, quest: Quest, type: string, at: Coord, tail?: Coord): EditResult {
  const squares = tail ? [at, tail] : [at]
  if (!squares.every((c) => isOnBoard(board, c))) return refuse('Outside the board')
  if (tail && hasBoardWall(board, at, tail)) return refuse('A large monster cannot stand across a wall')
  for (const c of squares) {
    const other = occupant(quest, c)
    if (other) return refuse(`There is ${other} here`)
  }
  return done({ ...quest, monsters: [...quest.monsters, { id: nextId(quest, 'monster'), type, at, ...(tail && { tail }) }] })
}

/** Furniture lies inside one room, top-left corner on `at`. */
export function placeFurniture(board: Board, quest: Quest, type: string, at: Coord, width: number, height: number): EditResult {
  const item: QuestFurniture = { id: nextId(quest, 'furniture'), type, at, width, height }
  const squares = furnitureSquares(item)
  if (!squares.every((c) => isOnBoard(board, c))) return refuse('Outside the board')
  const room = areaIdAt(board, at)
  if (board.areas.get(room)?.kind !== 'room' || squares.some((c) => areaIdAt(board, c) !== room)) {
    return refuse('Furniture must stand inside one room')
  }
  for (const c of squares) {
    const other = occupant(quest, c) ?? (floorTrapAt(quest, c) ? 'a trap' : null)
    if (other) return refuse(`There is ${other} in the way`)
  }
  return done({ ...quest, furniture: [...quest.furniture, item] })
}

export function placeRubble(board: Board, quest: Quest, at: Coord): EditResult {
  if (!isOnBoard(board, at)) return refuse('Outside the board')
  const other = occupant(quest, at) ?? (floorTrapAt(quest, at) ? 'a trap' : null)
  if (other) return refuse(`There is ${other} here`)
  return done({ ...quest, blocked: [...quest.blocked, at] })
}

/** A trap on a floor square, or inside the furniture standing there (sprung by a treasure search). */
export function placeTrap(board: Board, quest: Quest, type: string, at: Coord): EditResult {
  if (!isOnBoard(board, at)) return refuse('Outside the board')
  const furniture = furnitureAt(quest, at)
  if (furniture) {
    if (quest.traps.some((t) => t.furnitureId === furniture.id)) return refuse('This furniture is already trapped')
    return done({ ...quest, traps: [...quest.traps, { id: nextId(quest, 'trap'), type, furnitureId: furniture.id }] })
  }
  if (onStairs(quest, at) || onExit(quest, at) || onEntranceDoor(quest, at)) return refuse('The heroes come in or leave here')
  if (rubbleAt(quest, at)) return refuse('There is rubble here')
  if (floorTrapAt(quest, at)) return refuse('There is already a trap here')
  return done({ ...quest, traps: [...quest.traps, { id: nextId(quest, 'trap'), type, at }] })
}

/** Why 2×2 stairs cannot have their top-left corner on `at`, or null: four free squares of one area. */
function stairsError(board: Board, quest: Quest, at: Coord): string | null {
  const squares = squaresOf2x2(at)
  if (!squares.every((c) => isOnBoard(board, c))) return 'Outside the board'
  if (squares.some((c) => areaIdAt(board, c) !== areaIdAt(board, at))) return 'The stairs cannot cross a wall'
  for (const c of squares) {
    const other = monsterAt(quest, c) ? 'a monster' : furnitureAt(quest, c) ? 'furniture' : rubbleAt(quest, c) ? 'rubble' : null
    if (other ?? floorTrapAt(quest, c)) return `There is ${other ?? 'a trap'} in the way`
  }
  return null
}

const overlaps2x2 = (a: Coord, b: Coord) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2

/** The entrance stairs, where the heroes start. */
export function moveStairs(board: Board, quest: Quest, at: Coord): EditResult {
  const error = stairsError(board, quest, at)
  if (error) return refuse(error)
  if (quest.exit && overlaps2x2(quest.exit, at)) return refuse('The entrance and the exit cannot overlap')
  if (quest.exitDoor && squaresOf2x2(at).some((c) => sameSquare(c, quest.exitDoor!))) {
    return refuse('The entrance and the exit cannot overlap')
  }
  const { entranceDoor: _, ...withoutDoor } = quest
  return done({ ...withoutDoor, stairs: at })
}

/** Why a door on the edge of the board cannot stand by `at`, or null. */
function edgeDoorError(board: Board, quest: Quest, at: Coord): string | null {
  if (!isOnBoard(board, at)) return 'Outside the board'
  if (!edgeSide(board.width, board.height, at)) return 'Tap a square on the edge of the board, not a corner'
  const other = occupant(quest, at) ?? (floorTrapAt(quest, at) && 'a trap')
  return other ? `There is ${other} here` : null
}

/**
 * The door on the edge of the board where the heroes come in, instead of the stairs. Tapping it
 * again takes it away: the heroes start on the stairs again.
 */
export function placeEntranceDoor(board: Board, quest: Quest, at: Coord): EditResult {
  const { entranceDoor, ...rest } = quest
  if (entranceDoor && sameSquare(entranceDoor, at)) return done(rest)
  const error = edgeDoorError(board, rest, at)
  return error ? refuse(error) : done({ ...rest, entranceDoor: at })
}

/** The door on the edge of the board where the heroes leave, instead of exit stairs. Tapping it again takes it away. */
export function placeExitDoor(board: Board, quest: Quest, at: Coord): EditResult {
  const { exitDoor, exit: _, ...rest } = quest
  if (exitDoor && sameSquare(exitDoor, at)) return done(rest)
  const error = edgeDoorError(board, rest, at)
  return error ? refuse(error) : done({ ...rest, exitDoor: at })
}

/** The exit stairs; without them the exit is the entrance. Tapping the entrance removes the exit. */
export function placeExit(board: Board, quest: Quest, at: Coord): EditResult {
  if (onStairs(quest, at)) return done(withoutExit(quest))
  const error = stairsError(board, quest, at)
  if (error) return refuse(error)
  if (!quest.entranceDoor && overlaps2x2(quest.stairs, at)) return refuse('The entrance and the exit cannot overlap')
  if (quest.entranceDoor && squaresOf2x2(at).some((c) => sameSquare(c, quest.entranceDoor!))) {
    return refuse('The entrance and the exit cannot overlap')
  }
  return done({ ...withoutExit(quest), exit: at })
}

const withoutExit = (quest: Quest): Quest => {
  const { exit: _, exitDoor: __, ...rest } = quest
  return rest
}

/**
 * Adds a door on the wall between two adjacent squares; a door already there is removed, or
 * switched between normal and secret.
 */
export function toggleDoor(board: Board, quest: Quest, a: Coord, b: Coord, secret: boolean): EditResult {
  if (!isOnBoard(board, a) || !isOnBoard(board, b) || !isAdjacent(a, b)) return refuse('Outside the board')
  if (!hasBoardWall(board, a, b)) return refuse('Doors go on walls')
  const key = edgeKey(a, b)
  const existing = quest.doors.find((d) => edgeKey(d.a, d.b) === key)
  if (existing && !!existing.secret === secret) return done({ ...quest, doors: quest.doors.filter((d) => d !== existing) })
  if (existing) return done({ ...quest, doors: quest.doors.map((d) => (d === existing ? { ...d, secret } : d)) })
  const door = { id: nextId(quest, 'door'), a, b, ...(secret && { secret: true }) }
  return done({ ...quest, doors: [...quest.doors, door] })
}

/** Removes the top thing on a square: a monster, then a floor trap, furniture (with its trap), rubble. */
export function eraseAt(quest: Quest, at: Coord): EditResult {
  const monster = monsterAt(quest, at)
  if (monster) return done({ ...quest, monsters: quest.monsters.filter((m) => m !== monster) })
  const trap = floorTrapAt(quest, at)
  if (trap) return done({ ...quest, traps: quest.traps.filter((t) => t !== trap) })
  const furniture = furnitureAt(quest, at)
  if (furniture) {
    const trapped = quest.traps.find((t) => t.furnitureId === furniture.id)
    if (trapped) return done({ ...quest, traps: quest.traps.filter((t) => t !== trapped) })
    return done({ ...quest, furniture: quest.furniture.filter((f) => f !== furniture) })
  }
  if (rubbleAt(quest, at)) return done({ ...quest, blocked: quest.blocked.filter((b) => !sameSquare(b, at)) })
  if (onExit(quest, at)) return done(withoutExit(quest))
  if (onEntranceDoor(quest, at)) {
    const { entranceDoor: _, ...rest } = quest
    return done(rest)
  }
  return refuse('Nothing to remove here')
}

export function addTreasure(board: Board, quest: Quest, room: string, description: string, gold: number | undefined): EditResult {
  if (board.areas.get(room)?.kind !== 'room') return refuse('Treasure goes in a room')
  if (description.trim() === '') return refuse('Describe the treasure')
  if (gold !== undefined && (!Number.isInteger(gold) || gold < 0)) return refuse('Gold must be zero or a positive whole number')
  const treasure = { id: nextId(quest, 'treasure'), room, description: description.trim(), ...(gold && { gold }) }
  return done({ ...quest, treasures: [...quest.treasures, treasure] })
}

export const removeTreasure = (quest: Quest, id: string): Quest => ({
  ...quest,
  treasures: quest.treasures.filter((t) => t.id !== id),
})

// ---------------------------------------------------------------------------
// Notes and objective
// ---------------------------------------------------------------------------

/**
 * A new lettered note on a square, with the first free letter, shown when one of its squares is
 * seen; its text, squares and trigger are set afterwards.
 */
export function addNote(board: Board, quest: Quest, at: Coord): EditResult {
  if (!isOnBoard(board, at)) return refuse('Outside the board')
  const notes = quest.notes ?? []
  const note: QuestNote = { id: nextId(quest, 'note'), letter: nextNoteLetter(notes), text: '', squares: [at], shownWhen: 'seen' }
  return done({ ...quest, notes: [...notes, note] })
}

/** Writes the note's letter on one more square, or takes it away from one. */
export function toggleNoteSquare(board: Board, quest: Quest, noteId: string, at: Coord): EditResult {
  if (!isOnBoard(board, at)) return refuse('Outside the board')
  const note = quest.notes?.find((n) => n.id === noteId)
  if (!note) return refuse('Pick a note first')
  const has = note.squares.some((c) => sameSquare(c, at))
  const squares = has ? note.squares.filter((c) => !sameSquare(c, at)) : [...note.squares, at]
  if (squares.length === 0) return refuse('A note needs at least one square: delete the note instead')
  return done(updateNote(quest, noteId, { squares }))
}

export const updateNote = (
  quest: Quest,
  id: string,
  change: Partial<Pick<QuestNote, 'text' | 'squares' | 'shownWhen'>>,
): Quest => ({
  ...quest,
  notes: (quest.notes ?? []).map((n) => (n.id === id ? { ...n, ...change } : n)),
})

/** Names a room on the map; an empty name removes it. */
export function setRoomName(quest: Quest, room: string, name: string): Quest {
  const { [room]: _, ...others } = quest.roomNames ?? {}
  return { ...quest, roomNames: name.trim() === '' ? others : { ...others, [room]: name } }
}

export const removeNote = (quest: Quest, id: string): Quest => ({
  ...quest,
  notes: (quest.notes ?? []).filter((n) => n.id !== id),
})

export const setObjective = (quest: Quest, objective: QuestObjective): Quest => ({ ...quest, objective })
