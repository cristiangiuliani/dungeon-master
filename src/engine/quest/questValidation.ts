import { areaIdAt, type Board, hasBoardWall, isOnBoard } from '../board/board'
import { type Coord, edgeKey, isAdjacent, squareKey, squareLabel } from '../board/coords'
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
 * Returns human-readable problems with a quest; an empty list means the quest is playable. Imported
 * files are only checked for their shape, so this also guards everything the game and the screens
 * rely on: squares on the board, known types, unique ids.
 */
export function validateQuest(board: Board, types: QuestTypes, quest: Quest): string[] {
  const errors: string[] = []
  const occupied = new Map<string, string>()

  const known = (list: readonly { readonly id: string }[], id: string) => list.some((t) => t.id === id)
  for (const [items, kind] of [
    [quest.doors, 'door'],
    [quest.monsters, 'monster'],
    [quest.furniture, 'piece of furniture'],
    [quest.traps, 'trap'],
    [quest.treasures, 'treasure'],
  ] as const) {
    const ids = new Set<string>()
    for (const item of items) {
      if (ids.has(item.id)) errors.push(`Two of the quest's ${kind === 'piece of furniture' ? 'pieces of furniture' : `${kind}s`} share the id ${item.id}`)
      ids.add(item.id)
    }
  }

  const place = (c: Coord, what: string) => {
    if (!isOnBoard(board, c)) {
      errors.push(`${capitalize(what)} is outside the board`)
      return
    }
    const key = squareKey(c)
    const other = occupied.get(key)
    if (other) errors.push(`${capitalize(what)} overlaps ${other} on ${squareLabel(c)}`)
    else occupied.set(key, what)
  }

  if (quest.title.trim() === '') errors.push('The quest needs a title')

  const stairs = stairsSquares(quest)
  stairs.forEach((c) => place(c, 'the stairs'))
  if (stairs.every((c) => isOnBoard(board, c)) && stairs.some((c) => areaIdAt(board, c) !== areaIdAt(board, quest.stairs))) {
    errors.push('The stairs cross a wall')
  }
  if (quest.exit) {
    const exit = squaresOf2x2(quest.exit)
    exit.forEach((c) => place(c, 'the exit'))
    if (exit.every((c) => isOnBoard(board, c)) && exit.some((c) => areaIdAt(board, c) !== areaIdAt(board, quest.exit!))) {
      errors.push('The exit crosses a wall')
    }
  }
  for (const [door, what] of [
    [quest.entranceDoor, 'the entrance door'],
    [quest.exitDoor, 'the exit door'],
  ] as const) {
    if (!door) continue
    place(door, what)
    if (!edgeSide(board.width, board.height, door)) errors.push(`${capitalize(what)} must be on the edge of the board`)
  }
  for (const m of quest.monsters) {
    const what = `the monster on ${squareLabel(m.at)}`
    const type = types.monsters.find((t) => t.id === m.type)
    if (!type) errors.push(`${capitalize(what)} is of unknown type "${m.type}"`)
    else if (type.size === 2 && !m.tail) errors.push(`${capitalize(what)} must take two squares`)
    else if (type.size !== 2 && m.tail) errors.push(`${capitalize(what)} takes only one square`)
    place(m.at, what)
    if (m.tail) {
      place(m.tail, what)
      if (Math.abs(m.at.x - m.tail.x) + Math.abs(m.at.y - m.tail.y) !== 1) errors.push(`${capitalize(what)} must take two squares in a line`)
      else if (isOnBoard(board, m.at) && isOnBoard(board, m.tail) && hasBoardWall(board, m.at, m.tail)) {
        errors.push(`${capitalize(what)} stands across a wall`)
      }
    }
  }
  for (const f of quest.furniture) {
    const what = `the furniture on ${squareLabel(f.at)}`
    const type = types.furniture.find((t) => t.id === f.type)
    if (!type) errors.push(`${capitalize(what)} is of unknown type "${f.type}"`)
    // The piece on the map must match the physical one, turned or not.
    else if (!((f.width === type.width && f.height === type.height) || (f.width === type.height && f.height === type.width))) {
      errors.push(`${capitalize(what)} must be ${type.width}×${type.height}, like the piece`)
    }
    // Checked before listing its squares: a crafted file could make a piece huge.
    if (f.width < 1 || f.height < 1 || f.width > board.width || f.height > board.height) {
      errors.push(`${capitalize(what)} has an impossible size`)
      continue
    }
    const squares = furnitureSquares(f)
    squares.forEach((c) => place(c, what))
    if (!squares.every((c) => isOnBoard(board, c))) continue
    const room = areaIdAt(board, f.at)
    if (board.areas.get(room)?.kind !== 'room' || squares.some((c) => areaIdAt(board, c) !== room)) {
      errors.push(`${capitalize(what)} is not inside one room`)
    }
  }
  quest.blocked.forEach((c) => place(c, `the rubble on ${squareLabel(c)}`))

  const floorTraps = new Set<string>()
  const trappedFurniture = new Set<string>()
  for (const trap of quest.traps) {
    if (!known(types.traps, trap.type)) errors.push(`Trap ${trap.id} is of unknown type "${trap.type}"`)
    if (!!trap.at === !!trap.furnitureId) {
      errors.push(`Trap ${trap.id} must be either on a square or in a piece of furniture`)
    } else if (trap.at) {
      const what = `The trap on ${squareLabel(trap.at)}`
      if (!isOnBoard(board, trap.at)) errors.push(`${what} is outside the board`)
      else if (floorTraps.has(squareKey(trap.at))) errors.push(`Two traps on ${squareLabel(trap.at)}`)
      else {
        floorTraps.add(squareKey(trap.at))
        // A trap may lie under a monster, never under the stairs, furniture or rubble.
        const other = occupied.get(squareKey(trap.at))
        if (other && !other.startsWith('the monster')) errors.push(`${what} is under ${other}`)
      }
    } else if (trap.furnitureId) {
      const furniture = quest.furniture.find((f) => f.id === trap.furnitureId)
      if (!furniture) errors.push(`Trap ${trap.id} is in unknown furniture ${trap.furnitureId}`)
      else if (trappedFurniture.has(furniture.id)) errors.push(`The furniture on ${squareLabel(furniture.at)} has two traps`)
      else trappedFurniture.add(furniture.id)
    }
  }

  for (const treasure of quest.treasures) {
    if (board.areas.get(treasure.room)?.kind !== 'room') errors.push(`Treasure "${treasure.description}" is not in a room`)
    if (treasure.description.trim() === '') errors.push('A treasure has no description')
  }

  if (quest.wanderingMonster.trim() === '') errors.push('The wandering monster is missing')
  else {
    const wandering = types.monsters.find((t) => t.id === quest.wanderingMonster)
    if (!wandering) errors.push(`The wandering monster is of unknown type "${quest.wanderingMonster}"`)
    // It appears on one square next to the hero: a large monster could not be placed.
    else if (wandering.size === 2) errors.push('The wandering monster cannot be a large monster')
  }

  const doorEdges = new Set<string>()
  for (const door of quest.doors) {
    const what = `The door ${squareLabel(door.a)}–${squareLabel(door.b)}`
    if (!isOnBoard(board, door.a) || !isOnBoard(board, door.b)) {
      errors.push(`Door ${door.id} is outside the board`)
    } else if (!isAdjacent(door.a, door.b)) {
      errors.push(`${what} must connect two adjacent squares`)
    } else if (!hasBoardWall(board, door.a, door.b)) {
      errors.push(`${what} is not on a wall`)
    } else if (doorEdges.has(edgeKey(door.a, door.b))) {
      errors.push(`Two doors on the wall ${squareLabel(door.a)}–${squareLabel(door.b)}`)
    } else {
      doorEdges.add(edgeKey(door.a, door.b))
    }
  }

  const objective = quest.objective
  if (!objective) errors.push('The quest needs an objective')
  else {
    if (objective.text.trim() === '') errors.push('Describe the objective')
    const goal = objective.goal
    if (goal.kind === 'treasure') {
      const treasure = quest.treasures.find((t) => t.id === goal.treasureId)
      if (!treasure) errors.push('The treasure of the objective is no longer in the quest')
      // Heroes carry it under its description, and must bring this one out to win.
      else if (quest.treasures.some((t) => t !== treasure && t.description === treasure.description)) {
        errors.push(`Another treasure is also called "${treasure.description}": give the treasure of the objective its own description`)
      } else if (types.items?.some((i) => i.name.toLowerCase() === treasure.description.trim().toLowerCase())) {
        errors.push(`"${treasure.description}" is an ordinary item: give the treasure of the objective its own description`)
      }
    }
    if (goal.kind === 'monster' && !quest.monsters.some((m) => m.id === goal.monsterId)) {
      errors.push('The monster of the objective is no longer in the quest')
    }
  }
  const reward = quest.rewardGold
  if (reward !== undefined && (!Number.isInteger(reward) || reward < 0)) errors.push('The reward must be zero or a positive whole number')

  for (const note of quest.notes ?? []) {
    const what = `Note ${note.letter}`
    if (note.text.trim() === '') errors.push(`${what} has no text`)
    if (note.squares.length === 0 || !note.squares.every((c) => isOnBoard(board, c))) errors.push(`${what} needs squares on the board`)
  }

  return errors
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
