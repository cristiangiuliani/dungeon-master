import { english } from '../engine/messages'
import { applyAction, createGame, fallingBlockExits, type GameAction, type GameSetup, type GameState } from '../engine/game/game'

/**
 * Brings a log saved by app versions up to database version 4 in line with the First Light
 * rules, so games in progress can still be resumed. Only for those old logs: a log written by
 * the current rules must not go through it.
 * - A sprung trap now ends the hero's turn: a no-damage `resolveTrap` is added where none was
 *   entered (older versions had no trap effects), and the rest of that hero's turn is dropped.
 * - A falling block now moves the hero out from under it: the first free square is used.
 * - Secret doors are now found closed: an `openDoor` is added before the first step through one,
 *   and opening a door that is already open is dropped.
 * - A wandering monster no longer attacks when it appears (see dropWanderingAttacks).
 * - A hero at 0 body points who could heal waits to be saved (see acceptOldDeaths).
 */
export function upgradeLog(setup: GameSetup, log: readonly GameAction[]): GameAction[] {
  let { state } = createGame(setup)
  const upgraded: GameAction[] = []
  let skippingTurn = false

  const tryApply = (action: GameAction): string | null => {
    const result = applyAction(state, action)
    if (!result.ok) return english(result.reason)
    state = result.state
    upgraded.push(action)
    return null
  }
  const apply = (action: GameAction) => {
    const error = tryApply(action)
    if (error) throw new Error(`Invalid action in log (${action.type}): ${error}`)
  }
  const resolveTrap = (current: GameState, damage: number) => {
    const hero = current.heroes.find((h) => h.id === current.pendingTrap!.heroId)!
    const survives = hero.body - damage > 0
    const exit = fallingBlockExits(current)[0]
    apply(exit ? { type: 'resolveTrap', damage, moveTo: exit } : { type: 'resolveTrap', damage })
    // Older versions let a surviving hero go on with the turn: what followed is dropped.
    skippingTurn = survives
  }

  for (const action of log) {
    if (action.type === 'resolveTrap') {
      if (state.pendingTrap) resolveTrap(state, action.damage)
      continue
    }
    if (state.pendingTrap) resolveTrap(state, 0)
    if (skippingTurn) {
      if (action.type === 'endTurn') skippingTurn = false
      continue
    }
    if (action.type === 'openDoor' && state.openDoors.has(action.doorId)) continue
    if (isWanderingAttack(state, action)) continue

    const error = tryApply(action)
    if (!error) continue
    const closedDoor = action.type === 'step' ? closedSecretDoorOnStep(state, action.to) : undefined
    if (!closedDoor) throw new Error(`Invalid action in log (${action.type}): ${error}`)
    apply({ type: 'openDoor', doorId: closedDoor })
    apply(action)
  }
  return upgraded
}

/** A found, closed secret door between the moving hero and `to`, if that is what stops the step. */
function closedSecretDoorOnStep(state: GameState, to: { x: number; y: number }): string | undefined {
  const movement = state.movement
  if (!movement) return undefined
  const from = movement.path[movement.path.length - 1]
  const same = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x === b.x && a.y === b.y
  return state.setup.quest.doors.find(
    (d) =>
      d.secret &&
      state.revealedDoors.has(d.id) &&
      !state.openDoors.has(d.id) &&
      ((same(d.a, from) && same(d.b, to)) || (same(d.b, from) && same(d.a, to))),
  )?.id
}

/**
 * Brings a log saved up to database version 5 in line with the First Light wandering monster: it
 * now appears without attacking, so the damage entered for its attack in the heroes' phase is dropped.
 */
export function dropWanderingAttacks(setup: GameSetup, log: readonly GameAction[]): GameAction[] {
  let { state } = createGame(setup)
  const upgraded: GameAction[] = []
  for (const action of log) {
    if (isWanderingAttack(state, action)) continue
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`Invalid action in log (${action.type}): ${result.reason}`)
    state = result.state
    upgraded.push(action)
  }
  return upgraded
}

/** Monster damage entered in the heroes' phase: only an old wandering monster attack did that. */
const isWanderingAttack = (state: GameState, action: GameAction) =>
  action.type === 'resolveMonster' && state.phase === 'heroes' && !state.monsterPlan

/**
 * Brings a log saved up to database version 7 in line with the First Light death rule: a hero at
 * 0 body points who could still heal now waits to be saved. Older versions let them die at once,
 * so an `acceptDeath` is added wherever the log goes on without saving them.
 */
export function acceptOldDeaths(setup: GameSetup, log: readonly GameAction[]): GameAction[] {
  let { state } = createGame(setup)
  const upgraded: GameAction[] = []
  const apply = (action: GameAction) => {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`Invalid action in log (${action.type}): ${result.reason}`)
    state = result.state
    upgraded.push(action)
  }
  for (const action of log) {
    if (state.pendingDeath) apply({ type: 'acceptDeath' })
    apply(action)
  }
  if (state.pendingDeath) apply({ type: 'acceptDeath' })
  return upgraded
}
