import type { Coord } from './coords'

export interface QuestDoor {
  readonly id: string
  /** The two orthogonally adjacent squares the door connects. */
  readonly a: Coord
  readonly b: Coord
  /** Secret doors behave like walls until discovered. */
  readonly secret?: boolean
}

export interface QuestMonster {
  readonly id: string
  /** Monster type id from the rules pack. */
  readonly type: string
  readonly at: Coord
}

export interface QuestTrap {
  readonly id: string
  /** Trap type id from the rules pack. */
  readonly type: string
  /** Square of a floor trap; it springs when a hero steps on it. */
  readonly at?: Coord
  /** Furniture holding the trap (e.g. a trapped chest); it springs on a treasure search in that room. */
  readonly furnitureId?: string
}

/** Treasure placed by the quest in a room: found by the first hero who searches that room. */
export interface QuestTreasure {
  readonly id: string
  /** Board area id of the room. */
  readonly room: string
  readonly description: string
  /** Gold added to the finder's purse, if any. */
  readonly gold?: number
}

export interface QuestFurniture {
  readonly id: string
  /** Furniture type id from the rules pack. */
  readonly type: string
  /** Top-left square. */
  readonly at: Coord
  readonly width: number
  readonly height: number
}

export interface Quest {
  readonly id: string
  readonly title: string
  /** Top-left square of the 2×2 stairs where heroes start. */
  readonly stairs: Coord
  readonly doors: readonly QuestDoor[]
  readonly monsters: readonly QuestMonster[]
  readonly traps: readonly QuestTrap[]
  readonly furniture: readonly QuestFurniture[]
  /** Squares filled with rubble: impassable and opaque. */
  readonly blocked: readonly Coord[]
  readonly treasures: readonly QuestTreasure[]
  /** Monster type id that appears when a wandering monster card is drawn. */
  readonly wanderingMonster: string
}

export const stairsSquares = (quest: Quest): Coord[] => {
  const { x, y } = quest.stairs
  return [
    { x, y },
    { x: x + 1, y },
    { x, y: y + 1 },
    { x: x + 1, y: y + 1 },
  ]
}

export const furnitureSquares = (item: QuestFurniture): Coord[] => {
  const squares: Coord[] = []
  for (let dy = 0; dy < item.height; dy++) {
    for (let dx = 0; dx < item.width; dx++) {
      squares.push({ x: item.at.x + dx, y: item.at.y + dy })
    }
  }
  return squares
}
