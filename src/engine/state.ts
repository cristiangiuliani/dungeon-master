import { type Board, hasBoardWall, isOnBoard } from './board'
import { type Coord, edgeKey, type EdgeKey, sameSquare, squareKey, type SquareKey } from './coords'
import { furnitureSquares, type Quest, type QuestDoor } from './quest'
import type { RulesPack } from './rules'

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export interface HeroSetup {
  readonly id: string
  readonly name: string
  /** Hero class id from the rules pack. */
  readonly heroClass: string
}

export interface GameSetup {
  readonly board: Board
  readonly quest: Quest
  /** Heroes in turn order. They start on the stairs squares, in this order. */
  readonly heroes: readonly HeroSetup[]
  readonly rules: RulesPack
  /** Seed for the game's random choices (e.g. ties between monster targets). */
  readonly seed: number
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export interface HeroState extends HeroSetup {
  readonly position: Coord
  readonly body: number
  readonly mind: number
  readonly dead: boolean
}

export interface MonsterState {
  readonly id: string
  readonly type: string
  readonly position: Coord
  readonly body: number
  readonly dead: boolean
}

export interface MovementState {
  readonly heroId: string
  /** Movement points entered from the physical dice. */
  readonly points: number
  /** Squares visited, starting square included. */
  readonly path: readonly Coord[]
  /** Set when a trap stops the hero: no more steps, the movement must be closed. */
  readonly stoppedByTrap: boolean
}

/** What the active hero has already done this turn: one movement and one action. */
export interface HeroTurn {
  readonly moved: boolean
  readonly acted: boolean
}

/** The app's instruction for one monster: where to move it and whom it attacks. */
export interface MonsterPlan {
  readonly monsterId: string
  readonly from: Coord
  readonly to: Coord
  readonly targetHeroId: string | null
  readonly attackDice: number
}

export type Phase = 'heroes' | 'monsters' | 'defeat'

export interface GameState {
  readonly setup: GameSetup
  readonly round: number
  readonly phase: Phase
  readonly heroes: readonly HeroState[]
  readonly monsters: readonly MonsterState[]
  readonly activeHeroId: string
  readonly heroTurn: HeroTurn
  readonly movement: MovementState | null
  /** Monsters still to act in the current monster phase, in order. */
  readonly monsterQueue: readonly string[]
  readonly monsterPlan: MonsterPlan | null
  /** Pseudo-random generator state, see random.ts. */
  readonly rng: number
  readonly revealedSquares: ReadonlySet<SquareKey>
  readonly revealedDoors: ReadonlySet<string>
  readonly openDoors: ReadonlySet<string>
  readonly revealedMonsters: ReadonlySet<string>
  readonly revealedFurniture: ReadonlySet<string>
  readonly sprungTraps: ReadonlySet<string>
}

// ---------------------------------------------------------------------------
// Actions and events
// ---------------------------------------------------------------------------

export type GameAction =
  | { readonly type: 'startMovement'; readonly points: number }
  | { readonly type: 'step'; readonly to: Coord }
  | { readonly type: 'endMovement' }
  | { readonly type: 'openDoor'; readonly doorId: string }
  | { readonly type: 'attack'; readonly monsterId: string; readonly damage: number }
  | { readonly type: 'endTurn' }
  /** Confirms the current monster plan, with the damage the target hero took. */
  | { readonly type: 'resolveMonster'; readonly damage: number }

/** Things that happened because of an action, shown to the players. */
export type GameEvent =
  | {
      readonly type: 'revealed'
      readonly squares: readonly Coord[]
      readonly doorIds: readonly string[]
      readonly monsterIds: readonly string[]
      readonly furnitureIds: readonly string[]
    }
  | { readonly type: 'trapSprung'; readonly trapId: string; readonly heroId: string }
  | { readonly type: 'monsterKilled'; readonly monsterId: string }
  | { readonly type: 'heroDied'; readonly heroId: string }

// ---------------------------------------------------------------------------
// Shared queries
// ---------------------------------------------------------------------------

export const livingHeroes = (state: GameState): HeroState[] => state.heroes.filter((h) => !h.dead)

export const livingMonsters = (state: GameState): MonsterState[] => state.monsters.filter((m) => !m.dead)

export function activeHero(state: GameState): HeroState {
  const hero = state.heroes.find((h) => h.id === state.activeHeroId)
  if (!hero) throw new Error('Active hero not found')
  return hero
}

export const doorsByEdge = (quest: Quest): Map<EdgeKey, QuestDoor> =>
  new Map(quest.doors.map((d) => [edgeKey(d.a, d.b), d]))

/** True when movement and sight cannot cross the edge between two adjacent squares. */
export function isEdgeClosed(state: GameState, a: Coord, b: Coord): boolean {
  if (!hasBoardWall(state.setup.board, a, b)) return false
  const door = doorsByEdge(state.setup.quest).get(edgeKey(a, b))
  return !door || !state.openDoors.has(door.id)
}

/** Squares nobody can stand on: outside the board, rubble, furniture. */
export function isStaticallyBlocked(state: GameState, c: Coord): boolean {
  const { board, quest } = state.setup
  if (!isOnBoard(board, c)) return true
  if (quest.blocked.some((b) => sameSquare(b, c))) return true
  return quest.furniture.some((f) => furnitureSquares(f).some((s) => sameSquare(s, c)))
}

export const monsterAt = (state: GameState, c: Coord): MonsterState | undefined =>
  livingMonsters(state).find((m) => sameSquare(m.position, c))

export const heroAt = (state: GameState, c: Coord): HeroState | undefined =>
  livingHeroes(state).find((h) => sameSquare(h.position, c))

export const squareKeys = (squares: readonly Coord[]): Set<SquareKey> => new Set(squares.map(squareKey))
