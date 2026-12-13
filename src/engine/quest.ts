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

/** Where a lettered note sits, which decides when it is shown. */
export type NoteAnchor =
  /** Shown when the room is revealed. */
  | { readonly kind: 'room'; readonly room: string }
  /** Shown when the door is opened. */
  | { readonly kind: 'door'; readonly doorId: string }
  /** Shown when a hero steps on one of the squares. */
  | { readonly kind: 'squares'; readonly squares: readonly Coord[] }

/** A note of the quest, marked with a letter on the map, read aloud once when it is triggered. */
export interface QuestNote {
  readonly id: string
  readonly letter: string
  readonly text: string
  readonly anchor: NoteAnchor
}

/** How the app knows the objective is achieved. */
export type ObjectiveGoal =
  | { readonly kind: 'treasure'; readonly treasureId: string }
  | { readonly kind: 'monster'; readonly monsterId: string }
  /** The players tell the app. */
  | { readonly kind: 'other' }

export interface QuestObjective {
  readonly text: string
  readonly goal: ObjectiveGoal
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
  // Texts and goal: optional so that quests saved before them still load.
  /** Read aloud at the start. */
  readonly intro?: string
  /** What holds for the whole quest: shown at the start, always at hand. */
  readonly generalNotes?: string
  readonly notes?: readonly QuestNote[]
  readonly objective?: QuestObjective
  /** Gold split among the surviving heroes on victory. */
  readonly rewardGold?: number
  /** Top-left square of the 2×2 exit stairs; without it, the exit is the entrance stairs. */
  readonly exit?: Coord
}

export const stairsSquares = (quest: Quest): Coord[] => squaresOf2x2(quest.stairs)

export const exitSquares = (quest: Quest): Coord[] => squaresOf2x2(quest.exit ?? quest.stairs)

export const squaresOf2x2 = ({ x, y }: Coord): Coord[] => {
  return [
    { x, y },
    { x: x + 1, y },
    { x, y: y + 1 },
    { x: x + 1, y: y + 1 },
  ]
}

/** First free note letter: A to Z, then A2 to Z2, and so on. */
export function nextNoteLetter(notes: readonly QuestNote[]): string {
  const used = new Set(notes.map((n) => n.letter))
  for (let i = 0; ; i++) {
    const letter = String.fromCharCode(65 + (i % 26)) + (i < 26 ? '' : String(Math.floor(i / 26) + 1))
    if (!used.has(letter)) return letter
  }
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
