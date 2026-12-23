import { type Message, msg } from '../../engine/messages'
import { type Coord, sameSquare } from '../../engine/board/coords'
import {
  activeHero,
  applyAction,
  attackError,
  attackOptions,
  type AttackOption,
  castableSpells,
  disarmableTraps,
  disarmMethod,
  type DroppedItems,
  endMovementError,
  fallingBlockExits,
  type GameAction,
  type GameState,
  isInDungeon,
  itemReceivers,
  type JumpOption,
  jumpOptions,
  monsterSquares,
  openableDoors,
  reachableDrops,
  removableMonsters,
  spellTargets,
  stepsLeft,
  heroPhaseError,
  validSteps,
} from '../../engine/game/game'
import { furnitureSquares, type QuestDoor, type QuestTrap } from '../../engine/quest/quest'

/** A point of the board in squares, not rounded: where in the square matters for doors. */
export interface BoardPoint {
  readonly x: number
  readonly y: number
}

export const squareOf = (p: BoardPoint): Coord => ({ x: Math.floor(p.x), y: Math.floor(p.y) })

/** How close to a door (in squares) a tap must be to pick it rather than the square. */
const DOOR_ZONE = 0.3

function isOnDoor(door: QuestDoor, p: BoardPoint): boolean {
  const square = squareOf(p)
  const side = door.a.y === door.b.y
  const along = side ? square.y === door.a.y : square.x === door.a.x
  const distance = side ? Math.abs(p.x - Math.max(door.a.x, door.b.x)) : Math.abs(p.y - Math.max(door.a.y, door.b.y))
  return along && distance <= DOOR_ZONE
}

// ---------------------------------------------------------------------------
// Traps the hero can deal with
// ---------------------------------------------------------------------------

/** A known trap the active hero can jump (while moving) or try to disarm (as the action). */
export interface TrapOption {
  readonly trap: QuestTrap
  readonly squares: readonly Coord[]
  readonly jump?: JumpOption
  readonly disarm: boolean
}

export function trapOptions(state: GameState): TrapOption[] {
  const { quest } = state.setup
  const squares = (trap: QuestTrap) => {
    if (trap.at) return [trap.at]
    const furniture = quest.furniture.find((f) => f.id === trap.furnitureId)
    return furniture ? furnitureSquares(furniture) : []
  }
  return [
    ...jumpOptions(state).map((jump) => {
      const trap = quest.traps.find((t) => t.id === jump.trapId)!
      return { trap, squares: squares(trap), jump, disarm: false }
    }),
    // Shown only to who can disarm them: the others must remember where they are.
    ...(disarmMethod(state) === 'impossible' ? [] : disarmableTraps(state)).map((trap) => ({ trap, squares: squares(trap), disarm: true })),
  ]
}

// ---------------------------------------------------------------------------
// A tap on the map
// ---------------------------------------------------------------------------

export type MapTap =
  | { readonly kind: 'door'; readonly doorId: string }
  | { readonly kind: 'monster'; readonly monsterId: string }
  | { readonly kind: 'trap'; readonly trapId: string }
  | { readonly kind: 'step'; readonly to: Coord }
  | { readonly kind: 'drop'; readonly drop: DroppedItems }
  | { readonly kind: 'hero'; readonly heroId: string }

/** What a tap on the map means now, or null. Only things the players already know are ever tapped. */
export function tapOnMap(state: GameState, p: BoardPoint): MapTap | null {
  const square = squareOf(p)
  const doors = heroPhaseError(state) ? [] : openableDoors(state)
  const door = doors.find((d) => isOnDoor(d, p))
  if (door) return { kind: 'door', doorId: door.id }

  const monster = state.monsters.find(
    (m) => !m.dead && state.revealedMonsters.has(m.id) && monsterSquares(m).some((c) => sameSquare(c, square)),
  )
  if (monster) return { kind: 'monster', monsterId: monster.id }

  const trap = trapOptions(state).find((t) => t.squares.some((c) => sameSquare(c, square)))
  if (trap) return { kind: 'trap', trapId: trap.trap.id }

  if (validSteps(state).some((c) => sameSquare(c, square))) return { kind: 'step', to: square }

  // The square behind a closed door is a larger target than the door itself.
  const behind = doors.find((d) => {
    const beyond = sameSquare(d.a, activeHero(state).position) ? d.b : d.a
    return sameSquare(beyond, square)
  })
  if (behind) return { kind: 'door', doorId: behind.id }

  const drop = reachableDrops(state).find((d) => sameSquare(d.at, square))
  if (drop) return { kind: 'drop', drop }

  const hero = state.heroes.find((h) => isInDungeon(h) && sameSquare(h.position, square))
  return hero ? { kind: 'hero', heroId: hero.id } : null
}

/** The actions of one tap: when it leaves no movement points and nowhere to go, the movement ends by itself. */
export function withMovementEnd(state: GameState, actions: readonly GameAction[]): readonly GameAction[] {
  if (actions.length !== 1 || !['startMovement', 'step', 'jump'].includes(actions[0].type)) return actions
  const result = applyAction(state, actions[0])
  if (!result.ok || !result.state.movement) return actions
  const over = endMovementError(result.state) === null && stepsLeft(result.state.movement) === 0 && validSteps(result.state).length === 0
  return over ? [...actions, { type: 'endMovement' }] : actions
}

// ---------------------------------------------------------------------------
// Picking a target
// ---------------------------------------------------------------------------

/** What the players are choosing on the map, instead of a popup. */
export type Picking =
  | { readonly kind: 'attack' }
  | { readonly kind: 'spell'; readonly spellId: string }
  | { readonly kind: 'give'; readonly item: string }
  | { readonly kind: 'removeMonster' }
  /** The square where a hero steps out of a falling block, once the damage is entered. */
  | { readonly kind: 'blockExit'; readonly damage: number }

export type Target =
  | { readonly kind: 'hero'; readonly heroId: string }
  | { readonly kind: 'monster'; readonly monsterId: string }
  | { readonly kind: 'door'; readonly doorId: string }
  | { readonly kind: 'square'; readonly at: Coord }

const monsterTarget = (m: { readonly id: string }): Target => ({ kind: 'monster', monsterId: m.id })

export function pickTargets(state: GameState, picking: Picking): Target[] {
  switch (picking.kind) {
    case 'attack': {
      const ids = new Set(attackOptions(state).map((o) => o.monsterId))
      return [...ids].map((id) => monsterTarget({ id }))
    }
    case 'spell': {
      const spell = castableSpells(state).find((s) => s.id === picking.spellId)
      return spell ? spellTargets(state, spell) : []
    }
    case 'give':
      return itemReceivers(state).map((h) => ({ kind: 'hero', heroId: h.id }))
    case 'removeMonster':
      return removableMonsters(state).map(monsterTarget)
    case 'blockExit':
      return fallingBlockExits(state).map((at) => ({ kind: 'square', at }))
  }
}

/** The squares a target stands on; a door counts for the two squares it joins. */
export function targetSquares(state: GameState, target: Target): Coord[] {
  switch (target.kind) {
    case 'hero':
      return [state.heroes.find((h) => h.id === target.heroId)!.position]
    case 'monster':
      return monsterSquares(state.monsters.find((m) => m.id === target.monsterId)!)
    case 'door': {
      const door = state.setup.quest.doors.find((d) => d.id === target.doorId)!
      return [door.a, door.b]
    }
    case 'square':
      return [target.at]
  }
}

/** The targets under a tap: two heroes may share a pit, then the players choose between them. */
export function targetsAt(state: GameState, targets: readonly Target[], p: BoardPoint): Target[] {
  const { doors } = state.setup.quest
  const door = targets.find((t) => t.kind === 'door' && isOnDoor(doors.find((d) => d.id === t.doorId)!, p))
  if (door) return [door]
  return targets.filter((t) => t.kind !== 'door' && targetSquares(state, t).some((c) => sameSquare(c, squareOf(p))))
}

// ---------------------------------------------------------------------------
// Attack from the monster's popup
// ---------------------------------------------------------------------------

export interface AttackPreview {
  /** The state the attack is made in: with the movement in progress closed, if there is one. */
  readonly state: GameState
  readonly options: readonly AttackOption[]
  /** Why the active hero cannot attack this monster now, or null; `unreachable`: no weapon reaches it from here. */
  readonly error: Message | 'unreachable' | null
}

/** The active hero's attacks on a monster. In the middle of a movement, attacking ends it (decided with the user). */
export function attackPreview(state: GameState, monsterId: string): AttackPreview {
  let from = state
  if (state.movement && !heroPhaseError(state)) {
    const ended = applyAction(state, { type: 'endMovement' })
    if (!ended.ok) return { state, options: [], error: endMovementError(state) ?? ended.reason }
    from = ended.state
  }
  const error = attackError(from)
  if (error) return { state: from, options: [], error }
  if (activeHero(from).outside) return { state: from, options: [], error: msg('notEnteredYet') }
  const options = attackOptions(from).filter((o) => o.monsterId === monsterId)
  return { state: from, options, error: options.length === 0 ? 'unreachable' : null }
}
