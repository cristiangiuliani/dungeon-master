import { activeHero, disarmMethod, type GameAction, type GameState, validSteps } from '../../engine/game/game'
import { sameSquare, squareLabel } from '../../engine/board/coords'
import type { TrapOption } from './mapTaps'
import styles from '../Panel.module.css'

/** A known trap or sprung pit next to the hero: jump it, step on it, or try to disarm it. */
export function KnownTrap({
  state,
  option,
  dispatch,
  onBack,
}: {
  state: GameState
  option: TrapOption
  dispatch: (action: GameAction) => void
  onBack: () => void
}) {
  const { trap, jump, disarm } = option
  const method = disarmMethod(state)
  const at = trap.at
  return (
    <>
      {jump && (
        <>
          <p>
            Jump to {squareLabel(jump.landing)}: 2 movement points, roll one combat die. On a skull the hero lands on the trap.
          </p>
          <div className={styles.row}>
            <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'jump', over: jump.over, success: true })}>
              Jumped
            </button>
            <button type="button" onClick={() => dispatch({ type: 'jump', over: jump.over, success: false })}>
              Skull
            </button>
          </div>
        </>
      )}
      {at && validSteps(state).some((c) => sameSquare(c, at)) && (
        <button type="button" onClick={() => dispatch({ type: 'step', to: at })}>
          Step on it
        </button>
      )}
      {disarm && (
        <>
          <p>
            {at ? `The ${activeHero(state).name} moves onto it and rolls one combat die.` : 'Roll one combat die.'}{' '}
            {method === 'dwarf' ? 'It fails only on a black shield.' : 'It fails on a skull.'}
          </p>
          <div className={styles.row}>
            <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'disarmTrap', trapId: trap.id, success: true })}>
              Disarmed
            </button>
            <button type="button" onClick={() => dispatch({ type: 'disarmTrap', trapId: trap.id, success: false })}>
              {method === 'dwarf' ? 'Failed (black shield)' : 'Failed (skull)'}
            </button>
          </div>
        </>
      )}
      <button type="button" onClick={onBack}>
        Back
      </button>
    </>
  )
}
