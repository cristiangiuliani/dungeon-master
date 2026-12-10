import { areaAt, type Board, hasBoardWall, isOnBoard } from './board'
import {
  type Coord,
  edgeKey,
  type EdgeKey,
  isAdjacent,
  neighbors,
  sameSquare,
  squareKey,
  type SquareKey,
} from './coords'
import { hasLineOfSight } from './lineOfSight'
import { furnitureSquares, type Quest, type QuestDoor, stairsSquares } from './quest'

// ---------------------------------------------------------------------------
// Setup, state, actions, events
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
}

export interface HeroState extends HeroSetup {
  readonly position: Coord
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

export interface GameState {
  readonly setup: GameSetup
  readonly heroes: readonly HeroState[]
  readonly activeHeroId: string
  readonly movement: MovementState | null
  readonly revealedSquares: ReadonlySet<SquareKey>
  readonly revealedDoors: ReadonlySet<string>
  readonly openDoors: ReadonlySet<string>
  readonly revealedMonsters: ReadonlySet<string>
  readonly revealedFurniture: ReadonlySet<string>
  readonly sprungTraps: ReadonlySet<string>
}

export type GameAction =
  | { readonly type: 'selectHero'; readonly heroId: string }
  | { readonly type: 'startMovement'; readonly points: number }
  | { readonly type: 'step'; readonly to: Coord }
  | { readonly type: 'endMovement' }
  | { readonly type: 'openDoor'; readonly doorId: string }

/** Things that happened because of an action, shown to the players ("place this on the board"). */
export type GameEvent =
  | {
      readonly type: 'revealed'
      readonly squares: readonly Coord[]
      readonly doorIds: readonly string[]
      readonly monsterIds: readonly string[]
      readonly furnitureIds: readonly string[]
    }
  | { readonly type: 'trapSprung'; readonly trapId: string; readonly heroId: string }

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: string }

export interface HistoryEntry {
  readonly action: GameAction
  readonly events: readonly GameEvent[]
}

// ---------------------------------------------------------------------------
// Game creation and replay
// ---------------------------------------------------------------------------

export function createGame(setup: GameSetup): { state: GameState; events: GameEvent[] } {
  const { quest, heroes } = setup
  const stairs = stairsSquares(quest)
  if (heroes.length === 0) throw new Error('A game needs at least one hero')
  if (heroes.length > stairs.length) throw new Error(`At most ${stairs.length} heroes can start on the stairs`)

  const initial: GameState = {
    setup,
    heroes: heroes.map((hero, i) => ({ ...hero, position: stairs[i] })),
    activeHeroId: heroes[0].id,
    movement: null,
    revealedSquares: new Set(),
    revealedDoors: new Set(),
    openDoors: new Set(),
    revealedMonsters: new Set(),
    revealedFurniture: new Set(),
    sprungTraps: new Set(),
  }

  const { state, event } = updateReveal(initial)
  return { state, events: event ? [event] : [] }
}

/** Rebuilds the state from the action log. Invalid actions in the log are an error. */
export function replay(setup: GameSetup, actions: readonly GameAction[]): { state: GameState; history: HistoryEntry[] } {
  let { state } = createGame(setup)
  const history: HistoryEntry[] = []
  for (const action of actions) {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`Invalid action in log (${action.type}): ${result.reason}`)
    state = result.state
    history.push({ action, events: result.events })
  }
  return { state, history }
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export function applyAction(state: GameState, action: GameAction): ActionResult {
  switch (action.type) {
    case 'selectHero':
      return selectHero(state, action.heroId)
    case 'startMovement':
      return startMovement(state, action.points)
    case 'step':
      return step(state, action.to)
    case 'endMovement':
      return endMovement(state)
    case 'openDoor':
      return openDoor(state, action.doorId)
  }
}

const fail = (reason: string): ActionResult => ({ ok: false, reason })

function succeed(state: GameState, events: GameEvent[] = []): ActionResult {
  const { state: revealedState, event } = updateReveal(state)
  return { ok: true, state: revealedState, events: event ? [...events, event] : events }
}

function selectHero(state: GameState, heroId: string): ActionResult {
  if (!state.heroes.some((h) => h.id === heroId)) return fail('Unknown hero')
  if (state.movement) return fail('Finish the current movement first')
  return succeed({ ...state, activeHeroId: heroId })
}

function startMovement(state: GameState, points: number): ActionResult {
  if (state.movement) return fail('A movement is already in progress')
  if (!Number.isInteger(points) || points < 1) return fail('Movement points must be a positive whole number')
  const hero = activeHero(state)
  return succeed({
    ...state,
    movement: { heroId: hero.id, points, path: [hero.position], stoppedByTrap: false },
  })
}

function step(state: GameState, to: Coord): ActionResult {
  const error = stepError(state, to)
  if (error) return fail(error)

  const movement = state.movement!
  const heroId = movement.heroId
  const moved: GameState = {
    ...state,
    heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, position: to } : h)),
    movement: { ...movement, path: [...movement.path, to] },
  }

  const trap = state.setup.quest.traps.find((t) => sameSquare(t.at, to) && !state.sprungTraps.has(t.id))
  if (!trap) return succeed(moved)

  // A hidden trap springs immediately and ends the movement on its square.
  const sprung = new Set(state.sprungTraps).add(trap.id)
  return succeed(
    { ...moved, sprungTraps: sprung, movement: { ...moved.movement!, stoppedByTrap: true } },
    [{ type: 'trapSprung', trapId: trap.id, heroId }],
  )
}

function endMovement(state: GameState): ActionResult {
  const error = endMovementError(state)
  if (error) return fail(error)
  return succeed({ ...state, movement: null })
}

function openDoor(state: GameState, doorId: string): ActionResult {
  const door = state.setup.quest.doors.find((d) => d.id === doorId)
  if (!door) return fail('Unknown door')
  if (!state.revealedDoors.has(doorId)) return fail('This door has not been discovered')
  if (state.openDoors.has(doorId)) return fail('This door is already open')
  const hero = activeHero(state)
  if (!sameSquare(hero.position, door.a) && !sameSquare(hero.position, door.b)) {
    return fail('The hero must stand next to the door')
  }
  return succeed({ ...state, openDoors: new Set(state.openDoors).add(doorId) })
}

// ---------------------------------------------------------------------------
// Queries used by the UI
// ---------------------------------------------------------------------------

export const activeHero = (state: GameState): HeroState => {
  const hero = state.heroes.find((h) => h.id === state.activeHeroId)
  if (!hero) throw new Error('Active hero not found')
  return hero
}

export const stepsLeft = (movement: MovementState): number =>
  movement.stoppedByTrap ? 0 : movement.points - (movement.path.length - 1)

/** Why the active movement cannot step onto `to`, or null if it can. */
export function stepError(state: GameState, to: Coord): string | null {
  const movement = state.movement
  if (!movement) return 'Start a movement first'
  if (stepsLeft(movement) <= 0) return 'No movement points left'
  const { board, quest } = state.setup
  const from = movement.path[movement.path.length - 1]
  if (!isOnBoard(board, to)) return 'Outside the board'
  if (!isAdjacent(from, to)) return 'Heroes move one square at a time, without diagonals'
  if (isEdgeClosed(state, from, to)) return 'A wall or a closed door is in the way'
  if (quest.blocked.some((c) => sameSquare(c, to))) return 'The square is blocked'
  if (quest.furniture.some((f) => furnitureSquares(f).some((c) => sameSquare(c, to)))) {
    return 'Furniture is in the way'
  }
  if (quest.monsters.some((m) => sameSquare(m.at, to))) return 'Heroes cannot move through monsters'
  return null
}

export function validSteps(state: GameState): Coord[] {
  const movement = state.movement
  if (!movement) return []
  const from = movement.path[movement.path.length - 1]
  return neighbors(from).filter((c) => stepError(state, c) === null)
}

/** Why the active movement cannot end now, or null if it can. */
export function endMovementError(state: GameState): string | null {
  const movement = state.movement
  if (!movement) return 'No movement in progress'
  const mover = state.heroes.find((h) => h.id === movement.heroId)!
  const sharesSquare = state.heroes.some((h) => h.id !== mover.id && sameSquare(h.position, mover.position))
  if (sharesSquare) return 'Heroes can move through teammates but cannot stop on their square'
  return null
}

/** Last step can be undone only if it revealed nothing and sprang nothing. */
export function canUndoLastStep(history: readonly HistoryEntry[]): boolean {
  const last = history[history.length - 1]
  return last?.action.type === 'step' && last.events.length === 0
}

/** Revealed, closed doors next to the active hero. */
export function openableDoors(state: GameState): QuestDoor[] {
  const hero = activeHero(state)
  return state.setup.quest.doors.filter(
    (d) =>
      state.revealedDoors.has(d.id) &&
      !state.openDoors.has(d.id) &&
      (sameSquare(d.a, hero.position) || sameSquare(d.b, hero.position)),
  )
}

// ---------------------------------------------------------------------------
// Walls, doors and reveal
// ---------------------------------------------------------------------------

function doorsByEdge(quest: Quest): Map<EdgeKey, QuestDoor> {
  return new Map(quest.doors.map((d) => [edgeKey(d.a, d.b), d]))
}

/** True when movement and sight cannot cross the edge between two adjacent squares. */
function isEdgeClosed(state: GameState, a: Coord, b: Coord): boolean {
  if (!hasBoardWall(state.setup.board, a, b)) return false
  const door = doorsByEdge(state.setup.quest).get(edgeKey(a, b))
  return !door || !state.openDoors.has(door.id)
}

/**
 * Adds everything the heroes can currently see to the revealed sets.
 * A visible room square reveals the whole room; corridors are revealed square by square.
 */
function updateReveal(state: GameState): { state: GameState; event: GameEvent | null } {
  const { board, quest } = state.setup
  const blocked = new Set(quest.blocked.map(squareKey))
  const blockers = {
    edgeBlocked: (a: Coord, b: Coord) => isEdgeClosed(state, a, b),
    squareOpaque: (c: Coord) => blocked.has(squareKey(c)),
  }

  const revealedSquares = new Set(state.revealedSquares)
  const newSquares: Coord[] = []
  const reveal = (c: Coord) => {
    const key = squareKey(c)
    if (revealedSquares.has(key)) return
    revealedSquares.add(key)
    newSquares.push(c)
  }

  for (const hero of state.heroes) {
    for (let y = 0; y < board.height; y++) {
      for (let x = 0; x < board.width; x++) {
        const target = { x, y }
        if (revealedSquares.has(squareKey(target))) continue
        if (!hasLineOfSight(hero.position, target, blockers)) continue
        const area = areaAt(board, target)
        if (area.kind === 'room') area.squares.forEach(reveal)
        else reveal(target)
      }
    }
  }

  const isRevealed = (c: Coord) => revealedSquares.has(squareKey(c))

  const newlyRevealed = <T extends { id: string }>(items: readonly T[], seen: ReadonlySet<string>, visible: (item: T) => boolean) =>
    items.filter((item) => !seen.has(item.id) && visible(item)).map((item) => item.id)

  const doorIds = newlyRevealed(quest.doors, state.revealedDoors, (d) => !d.secret && (isRevealed(d.a) || isRevealed(d.b)))
  const monsterIds = newlyRevealed(quest.monsters, state.revealedMonsters, (m) => isRevealed(m.at))
  const furnitureIds = newlyRevealed(quest.furniture, state.revealedFurniture, (f) => furnitureSquares(f).some(isRevealed))

  if (newSquares.length === 0 && doorIds.length === 0 && monsterIds.length === 0 && furnitureIds.length === 0) {
    return { state, event: null }
  }

  return {
    state: {
      ...state,
      revealedSquares,
      revealedDoors: new Set([...state.revealedDoors, ...doorIds]),
      revealedMonsters: new Set([...state.revealedMonsters, ...monsterIds]),
      revealedFurniture: new Set([...state.revealedFurniture, ...furnitureIds]),
    },
    event: { type: 'revealed', squares: newSquares, doorIds, monsterIds, furnitureIds },
  }
}
