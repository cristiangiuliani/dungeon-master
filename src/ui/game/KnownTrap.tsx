import { heroName, useT } from '../../i18n/i18n'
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
  const t = useT()
  const { trap, jump, disarm } = option
  const method = disarmMethod(state)
  const at = trap.at
  return (
    <>
      {jump && (
        <>
          <p>{t.trap.jumpTo(squareLabel(jump.landing))}</p>
          <div className={styles.row}>
            <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'jump', over: jump.over, success: true })}>
              {t.trap.jumped}
            </button>
            <button type="button" onClick={() => dispatch({ type: 'jump', over: jump.over, success: false })}>
              {t.trap.skull}
            </button>
          </div>
        </>
      )}
      {at && validSteps(state).some((c) => sameSquare(c, at)) && (
        <button type="button" onClick={() => dispatch({ type: 'step', to: at })}>
          {t.trap.stepOn}
        </button>
      )}
      {disarm && (
        <>
          <p>
            {at ? t.trap.movesOnto(heroName(t, activeHero(state).name)) : t.trap.rollDie} {method === 'dwarf' ? t.trap.failsOnShield : t.trap.failsOnSkull}
          </p>
          <div className={styles.row}>
            <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'disarmTrap', trapId: trap.id, success: true })}>
              {t.trap.disarmed}
            </button>
            <button type="button" onClick={() => dispatch({ type: 'disarmTrap', trapId: trap.id, success: false })}>
              {method === 'dwarf' ? t.trap.failedShield : t.trap.failedSkull}
            </button>
          </div>
        </>
      )}
      <button type="button" onClick={onBack}>
        {t.game.back}
      </button>
    </>
  )
}
