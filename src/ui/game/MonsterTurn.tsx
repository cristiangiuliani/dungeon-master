import { heroName, monsterName, useT } from '../../i18n/i18n'
import { heroClassStats, monsterStats } from '../../engine/rules'
import { sameSquare, squareLabel } from '../../engine/board/coords'
import { type GameAction, type GameState, pitDice } from '../../engine/game/game'
import { Numbers } from './Numbers'
import styles from '../Panel.module.css'

/** Instructions for the monster acting in the monsters' phase. */
export function MonsterTurn({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const t = useT()
  const plan = state.monsterPlan
  if (!plan) return null
  const monster = state.monsters.find((m) => m.id === plan.monsterId)!
  const name = monsterName(t, monster.type)
  const target = state.heroes.find((h) => h.id === plan.targetHeroId)
  const moves = !sameSquare(plan.from, plan.to)

  if (plan.asleep) {
    const mind = monsterStats(state.setup.rules, monster.type).mind
    return (
      <>
        <p className={styles.big}>
          {t.monsterTurn.isAsleep(name, squareLabel(plan.from))}
        </p>
        <p>
          {mind > 0 ? t.monsterTurn.rollToWake(mind) : t.monsterTurn.noMind}
        </p>
        <div className={styles.row}>
          <button type="button" disabled={mind === 0} onClick={() => dispatch({ type: 'wakeRoll', wakes: true })}>
            {t.monsterTurn.wakesUp}
          </button>
          <button type="button" onClick={() => dispatch({ type: 'wakeRoll', wakes: false })}>
            {t.monsterTurn.stillAsleep}
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      {moves && (
        <p className={styles.step}>
          {plan.tailTo
            ? t.monsterTurn.fly(squareLabel(plan.from), squareLabel(plan.to), squareLabel(plan.tailTo))
            : t.monsterTurn.move(squareLabel(plan.from), squareLabel(plan.to))}
        </p>
      )}
      {target ? (
        <>
          <div className={styles.step}>
            <p>
              {t.monsterTurn.attacks} <strong>{heroName(t, target.name)}</strong>{t.monsterTurn.roll}
            </p>
            <div className={styles.dice}>
              <span>
                <strong>{plan.attackDice}</strong> {t.monsterTurn.attackDice}
              </span>
              <span>
                <strong>{pitDice(state, target.position, heroClassStats(state.setup.rules, target.heroClass).defend)}</strong> {t.monsterTurn.defendDice}
              </span>
            </div>
          </div>
          <h3>{t.monsterTurn.damageTaken}</h3>
          <Numbers from={0} to={6} onPick={(damage) => dispatch({ type: 'resolveMonster', damage })} />
        </>
      ) : (
        <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'resolveMonster', damage: 0 })}>
          {t.common.done}
        </button>
      )}
      {state.monsterQueue.length > 0 && <p className={styles.hint}>{t.monsterTurn.stillToAct(state.monsterQueue.length)}</p>}
    </>
  )
}
