import { type Board, hasBoardWall, isOnBoard } from './board'
import { type Coord, isAdjacent, squareKey, squareLabel } from './coords'
import { furnitureSquares, type Quest, stairsSquares } from './quest'

/** Returns human-readable problems with a quest; an empty list means the quest is playable. */
export function validateQuest(board: Board, quest: Quest): string[] {
  const errors: string[] = []
  const occupied = new Map<string, string>()

  const place = (c: Coord, what: string) => {
    if (!isOnBoard(board, c)) {
      errors.push(`${what} is outside the board`)
      return
    }
    const key = squareKey(c)
    const other = occupied.get(key)
    if (other) errors.push(`${what} overlaps ${other} on ${squareLabel(c)}`)
    else occupied.set(key, what)
  }

  stairsSquares(quest).forEach((c) => place(c, 'Stairs'))
  quest.monsters.forEach((m) => place(m.at, `Monster ${m.id}`))
  quest.furniture.forEach((f) => furnitureSquares(f).forEach((c) => place(c, `Furniture ${f.id}`)))
  quest.blocked.forEach((c) => place(c, `Rubble on ${squareLabel(c)}`))

  for (const trap of quest.traps) {
    if (!!trap.at === !!trap.furnitureId) {
      errors.push(`Trap ${trap.id} must be either on a square or in a piece of furniture`)
    } else if (trap.at && !isOnBoard(board, trap.at)) {
      errors.push(`Trap ${trap.id} is outside the board`)
    } else if (trap.furnitureId && !quest.furniture.some((f) => f.id === trap.furnitureId)) {
      errors.push(`Trap ${trap.id} is in unknown furniture ${trap.furnitureId}`)
    }
  }

  for (const treasure of quest.treasures) {
    if (board.areas.get(treasure.room)?.kind !== 'room') errors.push(`Treasure ${treasure.id} is not in a room`)
  }

  if (quest.wanderingMonster.trim() === '') errors.push('The wandering monster is missing')

  for (const door of quest.doors) {
    if (!isOnBoard(board, door.a) || !isOnBoard(board, door.b)) {
      errors.push(`Door ${door.id} is outside the board`)
    } else if (!isAdjacent(door.a, door.b)) {
      errors.push(`Door ${door.id} must connect two adjacent squares`)
    } else if (!hasBoardWall(board, door.a, door.b)) {
      errors.push(`Door ${door.id} is not on a wall`)
    }
  }

  return errors
}
