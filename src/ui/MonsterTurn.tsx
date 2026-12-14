import { monsterType } from '../data/rules'
import { heroClassStats, monsterStats } from '../engine/rules'
import { sameSquare, squareLabel } from '../engine/coords'
import { type GameAction, type GameState, pitDice } from '../engine/game'
import styles from './GamePanel.module.css'

const DAMAGE_VALUES = [0, 1, 2, 3, 4, 5, 6]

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
      <section className={styles.monsterTurn}>
        <h2>Monsters&apos; turn</h2>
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
      </section>
    )
  }

  return (
    <section className={styles.monsterTurn}>
      <h2>Monsters&apos; turn</h2>
      <p className={styles.big}>
        {name} on {squareLabel(plan.from)}
      </p>
      {moves && (
        <p>
          {plan.tailTo
            ? `Fly it to ${squareLabel(plan.to)} (head) and ${squareLabel(plan.tailTo)} (tail), over any figure in the way (highlighted on the map).`
            : `Move it to ${squareLabel(plan.to)} (highlighted on the map).`}
        </p>
      )}
      {target ? (
        <>
          <p>
            It attacks the <strong>{target.name}</strong> with {plan.attackDice} combat dice. Roll the attack and the{' '}
            {target.name}&apos;s defense ({pitDice(state, target.position, heroClassStats(state.setup.rules, target.heroClass).defend)} dice), then tap the damage taken.
          </p>
          <div className={styles.numbers}>
            {DAMAGE_VALUES.map((n) => (
              <button key={n} type="button" onClick={() => dispatch({ type: 'resolveMonster', damage: n })}>
                {n}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'resolveMonster', damage: 0 })}>
          Done
        </button>
      )}
      {state.monsterQueue.length > 0 && <p className={styles.hint}>Monsters still to act: {state.monsterQueue.length}</p>}
    </section>
  )
}
