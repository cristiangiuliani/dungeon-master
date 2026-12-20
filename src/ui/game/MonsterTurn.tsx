import { monsterType } from '../../data/rules'
import { heroClassStats, monsterStats } from '../../engine/rules'
import { sameSquare, squareLabel } from '../../engine/board/coords'
import { type GameAction, type GameState, pitDice } from '../../engine/game/game'
import { Numbers } from './Numbers'
import styles from '../Panel.module.css'

/** Instructions for the monster acting in the monsters' phase. */
export function MonsterTurn({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const plan = state.monsterPlan
  if (!plan) return null
  const monster = state.monsters.find((m) => m.id === plan.monsterId)!
  const name = monsterType(monster.type).name
  const target = state.heroes.find((h) => h.id === plan.targetHeroId)
  const moves = !sameSquare(plan.from, plan.to)

  if (plan.asleep) {
    const mind = monsterStats(state.setup.rules, monster.type).mind
    return (
      <>
        <p className={styles.big}>
          {name} on {squareLabel(plan.from)} is asleep
        </p>
        <p>
          {mind > 0
            ? `Roll ${mind} ${mind === 1 ? 'die' : 'dice'} (one per mind point): a 6 wakes it up.`
            : 'It has no mind points to roll: it stays asleep.'}
        </p>
        <div className={styles.row}>
          <button type="button" disabled={mind === 0} onClick={() => dispatch({ type: 'wakeRoll', wakes: true })}>
            It wakes up
          </button>
          <button type="button" onClick={() => dispatch({ type: 'wakeRoll', wakes: false })}>
            Still asleep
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
            ? `Fly it from ${squareLabel(plan.from)} to ${squareLabel(plan.to)} (head) and ${squareLabel(plan.tailTo)} (tail), over any figure in the way (highlighted on the map).`
            : `Move it from ${squareLabel(plan.from)} to ${squareLabel(plan.to)} (highlighted on the map).`}
        </p>
      )}
      {target ? (
        <>
          <div className={styles.step}>
            <p>
              It attacks the <strong>{target.name}</strong>: roll
            </p>
            <div className={styles.dice}>
              <span>
                <strong>{plan.attackDice}</strong> attack dice
              </span>
              <span>
                <strong>{pitDice(state, target.position, heroClassStats(state.setup.rules, target.heroClass).defend)}</strong> defend dice
              </span>
            </div>
          </div>
          <h3>Damage taken</h3>
          <Numbers from={0} to={6} onPick={(damage) => dispatch({ type: 'resolveMonster', damage })} />
        </>
      ) : (
        <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'resolveMonster', damage: 0 })}>
          Done
        </button>
      )}
      {state.monsterQueue.length > 0 && <p className={styles.hint}>Monsters still to act: {state.monsterQueue.length}</p>}
    </>
  )
}
