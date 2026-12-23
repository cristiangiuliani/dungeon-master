import { trapEffect, useT } from '../../i18n/i18n'
import { fallingBlockExits, type GameAction, type GameState } from '../../engine/game/game'
import { heroName } from './labels'
import type { Picking } from './mapTaps'
import { Numbers } from './Numbers'

/**
 * A trap has just sprung: the players apply its effect, enter the body points lost, and the turn
 * ends. Out of a falling block the hero also steps to a square, picked on the map afterwards.
 */
export function TrapEffect({
  state,
  dispatch,
  onPick,
}: {
  state: GameState
  dispatch: (action: GameAction) => void
  onPick: (picking: Picking) => void
}) {
  const t = useT()
  const pending = state.pendingTrap
  if (!pending) return null
  const trap = state.setup.quest.traps.find((t) => t.id === pending.trapId)!
  const hero = heroName(t, state, pending.heroId)
  // The hero steps out even when brought to 0: they may still be saved, and must not stay in the rubble.
  const stepsOut = fallingBlockExits(state).length > 0

  return (
    <>
      <p>{t.trap.springsOn(hero, trapEffect(t, trap.type) || t.trap.applyEffect)}</p>
      <h3>{t.trap.bodyLost}</h3>
      <Numbers from={0} to={6} onPick={(damage) => (stepsOut ? onPick({ kind: 'blockExit', damage }) : dispatch({ type: 'resolveTrap', damage }))} />
      {stepsOut && <p>{t.trap.thenJump(hero)}</p>}
    </>
  )
}
