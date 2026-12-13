import { areaIdAt, type Board, hasBoardWall, isOnBoard } from './board'
import { type Coord, edgeKey, isAdjacent, squareKey, squareLabel } from './coords'
import { furnitureSquares, type Quest, squaresOf2x2, stairsSquares } from './quest'

/** Returns human-readable problems with a quest; an empty list means the quest is playable. */
export function validateQuest(board: Board, quest: Quest): string[] {
  const errors: string[] = []
  const occupied = new Map<string, string>()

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
  quest.monsters.forEach((m) => place(m.at, `the monster on ${squareLabel(m.at)}`))
  for (const f of quest.furniture) {
    const what = `the furniture on ${squareLabel(f.at)}`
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
    if (goal.kind === 'treasure' && !quest.treasures.some((t) => t.id === goal.treasureId)) {
      errors.push('The treasure of the objective is no longer in the quest')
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
    const { anchor } = note
    if (anchor.kind === 'room' && board.areas.get(anchor.room)?.kind !== 'room') errors.push(`${what} is not in a room`)
    if (anchor.kind === 'door' && !quest.doors.some((d) => d.id === anchor.doorId)) errors.push(`${what} is on a door that is no longer there`)
    if (anchor.kind === 'squares' && (anchor.squares.length === 0 || !anchor.squares.every((c) => isOnBoard(board, c)))) {
      errors.push(`${what} needs squares on the board`)
    }
  }

  return errors
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
