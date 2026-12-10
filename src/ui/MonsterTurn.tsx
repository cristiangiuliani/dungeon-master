import { heroClass, monsterType } from '../data/rules'
import { sameSquare, squareLabel } from '../engine/coords'
import type { GameAction, GameState } from '../engine/game'
import styles from './GamePanel.module.css'

const DAMAGE_VALUES = [0, 1, 2, 3, 4, 5, 6]

/** Instructions for the acting monster: in the monsters' phase, or a wandering monster during a hero's turn. */
export function MonsterTurn({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const plan = state.monsterPlan
  if (!plan) return null
  const monster = state.monsters.find((m) => m.id === plan.monsterId)!
  const name = monsterType(monster.type).name
  const target = state.heroes.find((h) => h.id === plan.targetHeroId)
  const moves = !sameSquare(plan.from, plan.to)

  return (
    <section className={styles.monsterTurn}>
      <h2>{state.phase === 'monsters' ? "Monsters' turn" : 'Wandering monster!'}</h2>
      <p className={styles.big}>
        {name} on {squareLabel(plan.from)}
      </p>
      {moves && <p>Move it to {squareLabel(plan.to)} (highlighted on the map).</p>}
      {target ? (
        <>
          <p>
            It attacks the <strong>{target.name}</strong> with {plan.attackDice} combat dice. Roll the attack and the{' '}
            {target.name}&apos;s defense ({heroClass(target.heroClass).defend} dice), then tap the damage taken.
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
