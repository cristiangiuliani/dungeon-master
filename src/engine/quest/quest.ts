import type { LanguageCode } from './languages'
import type { Coord } from '../board/coords'
import type { QuestDraft } from './questDraft'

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
  /** The second square of a large monster (a dragon), next to `at`. */
  readonly tail?: Coord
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

/** When the app shows a lettered note. */
export type NoteTrigger =
  /** One of its squares is seen: a letter in a room shows when the room is revealed. */
  | 'seen'
  /** A hero steps on one of its squares. */
  | 'stepped'
  /** A door next to one of its squares is opened. */
  | 'doorOpened'
  /** Only when the players open it from the list of notes. */
  | 'manual'

/**
 * A note of the quest, as on the quest maps: a letter written on one or more squares (the same
 * letter may stand in several places), read aloud once when it is triggered.
 */
export interface QuestNote {
  readonly id: string
  readonly letter: string
  readonly text: string
  /** Squares where the letter is written. */
  readonly squares: readonly Coord[]
  readonly shownWhen: NoteTrigger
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
  /** The language of the quest's texts; quests made before it have none. */
  readonly language?: LanguageCode
  /** Top-left square of the 2×2 stairs where heroes start; unused when there is an entrance door. */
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
  /** One or two sentences shown when choosing a quest. */
  readonly description?: string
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
  /** Names written in rooms on the map (e.g. "Library"), by room id. */
  readonly roomNames?: Readonly<Record<string, string>>
  /**
   * A door on the edge of the board where the heroes enter instead of the stairs: the square just
   * inside it. The heroes line up outside and the door is open from the start.
   */
  readonly entranceDoor?: Coord
  /** A door on the edge of the board where the heroes leave: the square just inside it. */
  readonly exitDoor?: Coord
  /** The draft the quest was made from, kept so it can be shuffled into a new layout. */
  readonly draft?: QuestDraft
}

/** The 2×2 entrance stairs, when the heroes start on them. */
export const stairsSquares = (quest: Quest): Coord[] => (quest.entranceDoor ? [] : squaresOf2x2(quest.stairs))

/** Where the heroes come in and may retreat: the entrance stairs or the square inside the entrance door. */
export const entranceSquares = (quest: Quest): Coord[] =>
  quest.entranceDoor ? [quest.entranceDoor] : squaresOf2x2(quest.stairs)

/** Where the heroes leave after the objective: the exit door or stairs; without them, the entrance. */
export const exitSquares = (quest: Quest): Coord[] => {
  if (quest.exitDoor) return [quest.exitDoor]
  if (quest.exit) return squaresOf2x2(quest.exit)
  return entranceSquares(quest)
}

/** The side of the board a square on its edge faces; null inside the board and on the corners. */
export type BoardSide = 'left' | 'right' | 'top' | 'bottom'

export function edgeSide(width: number, height: number, { x, y }: Coord): BoardSide | null {
  const sides: BoardSide[] = []
  if (x === 0) sides.push('left')
  if (x === width - 1) sides.push('right')
  if (y === 0) sides.push('top')
  if (y === height - 1) sides.push('bottom')
  return sides.length === 1 ? sides[0] : null
}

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

/** Notes saved on 2026-12-13 were tied to a room, a door or squares. */
type OldNoteAnchor =
  | { readonly kind: 'room'; readonly room: string }
  | { readonly kind: 'door'; readonly doorId: string }
  | { readonly kind: 'squares'; readonly squares: readonly Coord[] }

/**
 * Brings a quest saved by an older version to the current shape: notes tied to a room become a
 * letter in the room's top-right square shown when seen, notes on a door a letter by the door
 * shown when it opens, notes on squares letters shown when a hero steps there.
 */
export function upgradeQuest(quest: Quest, roomSquares: (room: string) => readonly Coord[]): Quest {
  const notes = quest.notes as readonly (QuestNote & { anchor?: OldNoteAnchor })[] | undefined
  if (!notes?.some((n) => n.anchor)) return quest
  return {
    ...quest,
    notes: notes.map(({ anchor, ...note }): QuestNote => {
      if (!anchor) return note
      switch (anchor.kind) {
        case 'room': {
          const squares = roomSquares(anchor.room)
          const top = Math.min(...squares.map((c) => c.y))
          const right = Math.max(...squares.filter((c) => c.y === top).map((c) => c.x))
          return { ...note, squares: squares.length > 0 ? [{ x: right, y: top }] : [], shownWhen: 'seen' }
        }
        case 'door': {
          const door = quest.doors.find((d) => d.id === anchor.doorId)
          return { ...note, squares: door ? [door.a] : [], shownWhen: 'doorOpened' }
        }
        case 'squares':
          return { ...note, squares: anchor.squares, shownWhen: 'stepped' }
      }
    }),
  }
}

/** A large monster is placed from its first square, with its tail to the right, or below when turned. */
export const largeMonsterTail = (at: Coord, turned: boolean): Coord =>
  turned ? { x: at.x, y: at.y + 1 } : { x: at.x + 1, y: at.y }
