import { areaIdAt, type Board, hasBoardWall, isOnBoard } from './board'
import { type Coord, edgeKey, isAdjacent, sameSquare } from './coords'
import { furnitureSquares, type Quest, type QuestFurniture, stairsSquares } from './quest'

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

/** The next free id with this prefix (`monster-1`, `monster-2`…). */
function nextId(quest: Quest, prefix: string): string {
  const ids = new Set<string>([
    ...quest.doors.map((d) => d.id),
    ...quest.monsters.map((m) => m.id),
    ...quest.traps.map((t) => t.id),
    ...quest.furniture.map((f) => f.id),
    ...quest.treasures.map((t) => t.id),
  ])
  let n = 1
  while (ids.has(`${prefix}-${n}`)) n++
  return `${prefix}-${n}`
}

const onStairs = (quest: Quest, c: Coord) => stairsSquares(quest).some((s) => sameSquare(s, c))
export const furnitureAt = (quest: Quest, c: Coord): QuestFurniture | undefined =>
  quest.furniture.find((f) => furnitureSquares(f).some((s) => sameSquare(s, c)))
const monsterAt = (quest: Quest, c: Coord) => quest.monsters.find((m) => sameSquare(m.at, c))
const rubbleAt = (quest: Quest, c: Coord) => quest.blocked.some((b) => sameSquare(b, c))
const floorTrapAt = (quest: Quest, c: Coord) => quest.traps.find((t) => t.at && sameSquare(t.at, c))

/** What already stands on a square, for figures, furniture and rubble (traps lie under monsters). */
function occupant(quest: Quest, c: Coord): string | null {
  if (onStairs(quest, c)) return 'the stairs'
  if (monsterAt(quest, c)) return 'a monster'
  if (furnitureAt(quest, c)) return 'furniture'
  if (rubbleAt(quest, c)) return 'rubble'
  return null
}

export function placeMonster(board: Board, quest: Quest, type: string, at: Coord): EditResult {
  if (!isOnBoard(board, at)) return refuse('Outside the board')
  const other = occupant(quest, at)
  if (other) return refuse(`There is ${other} here`)
  return done({ ...quest, monsters: [...quest.monsters, { id: nextId(quest, 'monster'), type, at }] })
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
  if (onStairs(quest, at)) return refuse('There are the stairs here')
  if (rubbleAt(quest, at)) return refuse('There is rubble here')
  if (floorTrapAt(quest, at)) return refuse('There is already a trap here')
  return done({ ...quest, traps: [...quest.traps, { id: nextId(quest, 'trap'), type, at }] })
}

/** The 2×2 stairs, top-left corner on `at`: four free squares of one area. */
export function moveStairs(board: Board, quest: Quest, at: Coord): EditResult {
  const moved = { ...quest, stairs: at }
  const squares = stairsSquares(moved)
  if (!squares.every((c) => isOnBoard(board, c))) return refuse('Outside the board')
  if (squares.some((c) => areaIdAt(board, c) !== areaIdAt(board, at))) return refuse('The stairs cannot cross a wall')
  for (const c of squares) {
    const other = monsterAt(quest, c) ? 'a monster' : furnitureAt(quest, c) ? 'furniture' : rubbleAt(quest, c) ? 'rubble' : null
    if (other ?? floorTrapAt(quest, c)) return refuse(`There is ${other ?? 'a trap'} in the way`)
  }
  return done(moved)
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
