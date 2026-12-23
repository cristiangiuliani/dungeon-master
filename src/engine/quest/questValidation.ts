import { areaIdAt, type Board, hasBoardWall, isOnBoard } from '../board/board'
import { type Coord, edgeKey, isAdjacent, squareKey, squareLabel } from '../board/coords'
import { type Message, type MessageArgs, type MessageKey, msg, type Subject } from '../messages'
import { edgeSide, furnitureSquares, type Quest, squaresOf2x2, stairsSquares } from './quest'

/** The types a quest may use: the rules pack's monsters and traps, and the furniture the app knows. */
export interface QuestTypes {
  readonly monsters: readonly { readonly id: string; readonly size?: 2 }[]
  readonly traps: readonly { readonly id: string }[]
  readonly furniture: readonly { readonly id: string; readonly width: number; readonly height: number }[]
  /** Potions, weapons and tools of the rules pack: the objective's treasure cannot be one of them. */
  readonly items?: readonly { readonly name: string }[]
}

/**
 * Returns the problems of a quest; an empty list means the quest is playable. Imported
 * files are only checked for their shape, so this also guards everything the game and the screens
 * rely on: squares on the board, known types, unique ids.
 */
export function validateQuest(board: Board, types: QuestTypes, quest: Quest): Message[] {
  const errors: Message[] = []
  const error = <K extends MessageKey>(key: K, ...values: MessageArgs<K>) => errors.push(msg(key, ...values))
  const occupied = new Map<string, Subject>()

  const known = (list: readonly { readonly id: string }[], id: string) => list.some((t) => t.id === id)
  for (const [items, kind] of [
    [quest.doors, 'door'],
    [quest.monsters, 'monster'],
    [quest.furniture, 'furniture'],
    [quest.traps, 'trap'],
    [quest.treasures, 'treasure'],
  ] as const) {
    const ids = new Set<string>()
    for (const item of items) {
      if (ids.has(item.id)) error('sharedId', { kind, id: item.id })
      ids.add(item.id)
    }
  }

  const place = (c: Coord, what: Subject) => {
    if (!isOnBoard(board, c)) {
      error('isOutside', { what })
      return
    }
    const key = squareKey(c)
    const other = occupied.get(key)
    if (other) error('overlaps', { what, other, at: squareLabel(c) })
    else occupied.set(key, what)
  }

  if (quest.title.trim() === '') error('needsTitle')

  const stairs = stairsSquares(quest)
  stairs.forEach((c) => place(c, { kind: 'stairs' }))
  if (stairs.every((c) => isOnBoard(board, c)) && stairs.some((c) => areaIdAt(board, c) !== areaIdAt(board, quest.stairs))) {
    error('stairsCrossWall')
  }
  if (quest.exit) {
    const exit = squaresOf2x2(quest.exit)
    exit.forEach((c) => place(c, { kind: 'exit' }))
    if (exit.every((c) => isOnBoard(board, c)) && exit.some((c) => areaIdAt(board, c) !== areaIdAt(board, quest.exit!))) {
      error('exitCrossesWall')
    }
  }
  for (const [door, what] of [
    [quest.entranceDoor, { kind: 'entranceDoor' }],
    [quest.exitDoor, { kind: 'exitDoor' }],
  ] as const) {
    if (!door) continue
    place(door, what)
    if (!edgeSide(board.width, board.height, door)) error('notOnEdge', { what })
  }
  for (const m of quest.monsters) {
    const what: Subject = { kind: 'monster', at: squareLabel(m.at) }
    const type = types.monsters.find((t) => t.id === m.type)
    if (!type) error('unknownType', { what, type: m.type })
    else if (type.size === 2 && !m.tail) error('takesTwoSquares', { what })
    else if (type.size !== 2 && m.tail) error('takesOneSquare', { what })
    place(m.at, what)
    if (m.tail) {
      place(m.tail, what)
      if (Math.abs(m.at.x - m.tail.x) + Math.abs(m.at.y - m.tail.y) !== 1) error('twoSquaresInLine', { what })
      else if (isOnBoard(board, m.at) && isOnBoard(board, m.tail) && hasBoardWall(board, m.at, m.tail)) {
        error('acrossWall', { what })
      }
    }
  }
  for (const f of quest.furniture) {
    const what: Subject = { kind: 'furniture', at: squareLabel(f.at) }
    const type = types.furniture.find((t) => t.id === f.type)
    if (!type) error('unknownType', { what, type: f.type })
    // The piece on the map must match the physical one, turned or not.
    else if (!((f.width === type.width && f.height === type.height) || (f.width === type.height && f.height === type.width))) {
      error('furnitureSize', { what, width: type.width, height: type.height })
    }
    // Checked before listing its squares: a crafted file could make a piece huge.
    if (f.width < 1 || f.height < 1 || f.width > board.width || f.height > board.height) {
      error('impossibleSize', { what })
      continue
    }
    const squares = furnitureSquares(f)
    squares.forEach((c) => place(c, what))
    if (!squares.every((c) => isOnBoard(board, c))) continue
    const room = areaIdAt(board, f.at)
    if (board.areas.get(room)?.kind !== 'room' || squares.some((c) => areaIdAt(board, c) !== room)) {
      error('notInOneRoom', { what })
    }
  }
  quest.blocked.forEach((c) => place(c, { kind: 'rubble', at: squareLabel(c) }))

  const floorTraps = new Set<string>()
  const trappedFurniture = new Set<string>()
  for (const trap of quest.traps) {
    if (!known(types.traps, trap.type)) error('unknownTrapType', { id: trap.id, type: trap.type })
    if (!!trap.at === !!trap.furnitureId) {
      error('trapPlace', { id: trap.id })
    } else if (trap.at) {
      const at = squareLabel(trap.at)
      if (!isOnBoard(board, trap.at)) error('trapOutside', { at })
      else if (floorTraps.has(squareKey(trap.at))) error('twoTraps', { at })
      else {
        floorTraps.add(squareKey(trap.at))
        // A trap may lie under a monster, never under the stairs, furniture or rubble.
        const other = occupied.get(squareKey(trap.at))
        if (other && other.kind !== 'monster') error('trapUnder', { at, other })
      }
    } else if (trap.furnitureId) {
      const furniture = quest.furniture.find((f) => f.id === trap.furnitureId)
      if (!furniture) error('unknownTrapFurniture', { id: trap.id, furniture: trap.furnitureId })
      else if (trappedFurniture.has(furniture.id)) error('furnitureTwoTraps', { at: squareLabel(furniture.at) })
      else trappedFurniture.add(furniture.id)
    }
  }

  for (const treasure of quest.treasures) {
    if (board.areas.get(treasure.room)?.kind !== 'room') error('treasureNotInRoom', { description: treasure.description })
    if (treasure.description.trim() === '') error('treasureNoDescription')
  }

  if (quest.wanderingMonster.trim() === '') error('wanderingMissing')
  else {
    const wandering = types.monsters.find((t) => t.id === quest.wanderingMonster)
    if (!wandering) error('wanderingUnknown', { type: quest.wanderingMonster })
    // It appears on one square next to the hero: a large monster could not be placed.
    else if (wandering.size === 2) error('wanderingLarge')
  }

  const doorEdges = new Set<string>()
  for (const door of quest.doors) {
    const what = `${squareLabel(door.a)}–${squareLabel(door.b)}`
    if (!isOnBoard(board, door.a) || !isOnBoard(board, door.b)) {
      error('doorOutside', { id: door.id })
    } else if (!isAdjacent(door.a, door.b)) {
      error('doorNotAdjacent', { door: what })
    } else if (!hasBoardWall(board, door.a, door.b)) {
      error('doorNotOnWall', { door: what })
    } else if (doorEdges.has(edgeKey(door.a, door.b))) {
      error('twoDoors', { door: what })
    } else {
      doorEdges.add(edgeKey(door.a, door.b))
    }
  }

  const objective = quest.objective
  if (!objective) error('needsObjective')
  else {
    if (objective.text.trim() === '') error('describeObjective')
    const goal = objective.goal
    if (goal.kind === 'treasure') {
      const treasure = quest.treasures.find((t) => t.id === goal.treasureId)
      if (!treasure) error('objectiveTreasureGone')
      // Heroes carry it under its description, and must bring this one out to win.
      else if (quest.treasures.some((t) => t !== treasure && t.description === treasure.description)) {
        error('sameTreasureName', { description: treasure.description })
      } else if (types.items?.some((i) => i.name.toLowerCase() === treasure.description.trim().toLowerCase())) {
        error('ordinaryItem', { description: treasure.description })
      }
    }
    if (goal.kind === 'monster' && !quest.monsters.some((m) => m.id === goal.monsterId)) {
      error('objectiveMonsterGone')
    }
  }
  const reward = quest.rewardGold
  if (reward !== undefined && (!Number.isInteger(reward) || reward < 0)) error('rewardWhole')

  for (const note of quest.notes ?? []) {
    const { letter } = note
    if (note.text.trim() === '') error('noteNoText', { letter })
    if (note.squares.length === 0 || !note.squares.every((c) => isOnBoard(board, c))) error('noteNeedsSquares', { letter })
  }

  return errors
}

