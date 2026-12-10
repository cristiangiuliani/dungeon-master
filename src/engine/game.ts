import { isOnBoard } from './board'
import { type Coord, isAdjacent, neighbors, sameSquare } from './coords'
import { planMonster } from './monsterAI'
import { stairsSquares, type QuestDoor } from './quest'
import { updateReveal } from './reveal'
import { heroClassStats, monsterStats } from './rules'
import {
  activeHero,
  type GameAction,
  type GameEvent,
  type GameSetup,
  type GameState,
  isEdgeClosed,
  isStaticallyBlocked,
  livingHeroes,
  type MonsterState,
  monsterAt,
  type MovementState,
} from './state'

export * from './state'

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
  const { quest, heroes, rules } = setup
  const stairs = stairsSquares(quest)
  if (heroes.length === 0) throw new Error('A game needs at least one hero')
  if (heroes.length > stairs.length) throw new Error(`At most ${stairs.length} heroes can start on the stairs`)

  const initial: GameState = {
    setup,
    round: 1,
    phase: 'heroes',
    heroes: heroes.map((hero, i) => {
      const stats = heroClassStats(rules, hero.heroClass)
      return { ...hero, position: stairs[i], body: stats.body, mind: stats.mind, dead: false }
    }),
    monsters: quest.monsters.map((m) => ({
      id: m.id,
      type: m.type,
      position: m.at,
      body: monsterStats(rules, m.type).body,
      dead: false,
    })),
    activeHeroId: heroes[0].id,
    heroTurn: { moved: false, acted: false },
    movement: null,
    monsterQueue: [],
    monsterPlan: null,
    rng: setup.seed,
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
  if (state.phase === 'defeat') return fail('The quest is over')
  switch (action.type) {
    case 'startMovement':
      return startMovement(state, action.points)
    case 'step':
      return step(state, action.to)
    case 'endMovement':
      return endMovement(state)
    case 'openDoor':
      return openDoor(state, action.doorId)
    case 'attack':
      return attack(state, action.monsterId, action.damage)
    case 'endTurn':
      return endTurn(state)
    case 'resolveMonster':
      return resolveMonster(state, action.damage)
  }
}

const fail = (reason: string): ActionResult => ({ ok: false, reason })

function succeed(state: GameState, events: GameEvent[] = []): ActionResult {
  const { state: revealedState, event } = updateReveal(state)
  return { ok: true, state: revealedState, events: event ? [...events, event] : events }
}

const isDamage = (n: number) => Number.isInteger(n) && n >= 0

function heroPhaseError(state: GameState): string | null {
  return state.phase === 'heroes' ? null : "It is the monsters' turn"
}

function startMovement(state: GameState, points: number): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  if (state.movement) return fail('A movement is already in progress')
  if (state.heroTurn.moved) return fail('This hero has already moved this turn')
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
  return succeed(
    {
      ...moved,
      sprungTraps: new Set(state.sprungTraps).add(trap.id),
      movement: { ...moved.movement!, stoppedByTrap: true },
    },
    [{ type: 'trapSprung', trapId: trap.id, heroId }],
  )
}

function endMovement(state: GameState): ActionResult {
  const error = endMovementError(state)
  if (error) return fail(error)
  return succeed({ ...state, movement: null, heroTurn: { ...state.heroTurn, moved: true } })
}

function openDoor(state: GameState, doorId: string): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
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

function attack(state: GameState, monsterId: string, damage: number): ActionResult {
  const error = actionError(state)
  if (error) return fail(error)
  if (!attackableMonsters(state).some((m) => m.id === monsterId)) return fail('The hero cannot attack this monster')
  if (!isDamage(damage)) return fail('Damage must be zero or a positive whole number')

  const events: GameEvent[] = []
  const monsters = state.monsters.map((m) => {
    if (m.id !== monsterId) return m
    const body = Math.max(0, m.body - damage)
    if (body === 0) events.push({ type: 'monsterKilled', monsterId })
    return { ...m, body, dead: body === 0 }
  })
  return succeed({ ...state, monsters, heroTurn: { ...state.heroTurn, acted: true } }, events)
}

function endTurn(state: GameState): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  if (state.movement) return fail('Finish the movement first')

  const order = state.heroes
  const index = order.findIndex((h) => h.id === state.activeHeroId)
  const next = order.slice(index + 1).find((h) => !h.dead)
  if (next) return succeed({ ...state, activeHeroId: next.id, heroTurn: { moved: false, acted: false } })

  // All heroes have played: the revealed, living monsters act in quest order.
  const queue = state.monsters.filter((m) => !m.dead && state.revealedMonsters.has(m.id)).map((m) => m.id)
  return succeed(nextMonster({ ...state, phase: 'monsters', monsterQueue: queue, monsterPlan: null }))
}

function resolveMonster(state: GameState, damage: number): ActionResult {
  const plan = state.monsterPlan
  if (state.phase !== 'monsters' || !plan) return fail('No monster is acting')
  if (!isDamage(damage)) return fail('Damage must be zero or a positive whole number')
  if (!plan.targetHeroId && damage > 0) return fail('This monster attacks nobody')

  const events: GameEvent[] = []
  const monsters = state.monsters.map((m) => (m.id === plan.monsterId ? { ...m, position: plan.to } : m))
  const heroes = state.heroes.map((h) => {
    if (h.id !== plan.targetHeroId) return h
    const body = Math.max(0, h.body - damage)
    if (body === 0) events.push({ type: 'heroDied', heroId: h.id })
    return { ...h, body, dead: body === 0 }
  })

  const moved: GameState = { ...state, monsters, heroes, monsterPlan: null }
  if (livingHeroes(moved).length === 0) return succeed({ ...moved, phase: 'defeat', monsterQueue: [] }, events)
  return succeed(nextMonster(moved), events)
}

/**
 * Plans the next monster in the queue. Monsters that would neither move nor attack are
 * skipped; when the queue is empty a new round starts with the first living hero.
 */
function nextMonster(state: GameState): GameState {
  let current = state
  while (current.monsterQueue.length > 0) {
    const [monsterId, ...rest] = current.monsterQueue
    const monster = current.monsters.find((m) => m.id === monsterId)!
    current = { ...current, monsterQueue: rest }
    if (monster.dead) continue
    const { plan, rng } = planMonster(current, monsterId)
    current = { ...current, rng }
    if (plan.targetHeroId || !sameSquare(plan.from, plan.to)) return { ...current, monsterPlan: plan }
  }

  const first = current.heroes.find((h) => !h.dead)!
  return {
    ...current,
    round: current.round + 1,
    phase: 'heroes',
    activeHeroId: first.id,
    heroTurn: { moved: false, acted: false },
    monsterPlan: null,
  }
}

// ---------------------------------------------------------------------------
// Queries used by the UI
// ---------------------------------------------------------------------------

export const stepsLeft = (movement: MovementState): number =>
  movement.stoppedByTrap ? 0 : movement.points - (movement.path.length - 1)

/** Why the active movement cannot step onto `to`, or null if it can. */
export function stepError(state: GameState, to: Coord): string | null {
  const movement = state.movement
  if (!movement) return 'Start a movement first'
  if (stepsLeft(movement) <= 0) return 'No movement points left'
  const from = movement.path[movement.path.length - 1]
  if (!isAdjacent(from, to)) return 'Heroes move one square at a time, without diagonals'
  const { board, quest } = state.setup
  if (!isOnBoard(board, to)) return 'Outside the board'
  if (quest.blocked.some((c) => sameSquare(c, to))) return 'The square is blocked'
  if (isStaticallyBlocked(state, to)) return 'Furniture is in the way'
  if (isEdgeClosed(state, from, to)) return 'A wall or a closed door is in the way'
  if (monsterAt(state, to)) return 'Heroes cannot move through monsters'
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
  const sharesSquare = livingHeroes(state).some((h) => h.id !== mover.id && sameSquare(h.position, mover.position))
  if (sharesSquare) return 'Heroes can move through teammates but cannot stop on their square'
  return null
}

/** Why the active hero cannot take an action now (attack, later search and spells), or null. */
export function actionError(state: GameState): string | null {
  const error = heroPhaseError(state)
  if (error) return error
  if (state.movement) return 'Finish the movement first'
  if (state.heroTurn.acted) return 'This hero has already acted this turn'
  return null
}

/** Revealed, living monsters orthogonally next to the active hero, with no wall in between. */
export function attackableMonsters(state: GameState): MonsterState[] {
  if (state.phase !== 'heroes') return []
  const hero = activeHero(state)
  return state.monsters.filter(
    (m) =>
      !m.dead &&
      state.revealedMonsters.has(m.id) &&
      isAdjacent(m.position, hero.position) &&
      !isEdgeClosed(state, m.position, hero.position),
  )
}

/**
 * The last action can be undone (to fix input mistakes) only if it revealed nothing and
 * sprang no trap: undoing must never let players peek at hidden things.
 */
export function canUndoLast(history: readonly HistoryEntry[]): boolean {
  const last = history[history.length - 1]
  return !!last && !last.events.some((e) => e.type === 'revealed' || e.type === 'trapSprung')
}

/** Revealed, closed doors next to the active hero. */
export function openableDoors(state: GameState): QuestDoor[] {
  if (state.phase !== 'heroes') return []
  const hero = activeHero(state)
  return state.setup.quest.doors.filter(
    (d) =>
      state.revealedDoors.has(d.id) &&
      !state.openDoors.has(d.id) &&
      (sameSquare(d.a, hero.position) || sameSquare(d.b, hero.position)),
  )
}
