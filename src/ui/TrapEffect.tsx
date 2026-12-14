import { useState } from 'react'
import { trapType } from '../data/rules'
import { type Coord, sameSquare, squareLabel } from '../engine/coords'
import { fallingBlockExits, type GameAction, type GameState } from '../engine/game'
import styles from './GamePanel.module.css'
import { heroName, trapName } from './labels'

const DAMAGE_VALUES = [0, 1, 2, 3, 4, 5, 6]

/** A trap has just sprung: the players apply its effect, enter the body points lost, and the turn ends. */
export function TrapEffect({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const [exit, setExit] = useState<Coord | null>(null)
  const pending = state.pendingTrap
  if (!pending) return null
  const trap = state.setup.quest.traps.find((t) => t.id === pending.trapId)!
  const hero = heroName(state, pending.heroId)
  const exits = fallingBlockExits(state)

  const resolve = (damage: number) => {
    // The hero steps out even when brought to 0: they may still be saved, and must not stay in the rubble.
    const moveTo = exits.length > 0 ? (exit ?? undefined) : undefined
    dispatch({ type: 'resolveTrap', damage, moveTo })
    setExit(null)
  }

  return (
    <section className={styles.monsterTurn}>
      <h2>Trap!</h2>
      <p className={styles.big}>{trapName(state, trap)}</p>
      <p>
        It springs on the <strong>{hero}</strong>. {trapType(trap.type).effect || 'Apply its effect as the rules say.'} The {hero}&apos;s turn ends.
      </p>
      {exits.length > 0 && (
        <>
          <p className={styles.hint}>The {hero} jumps out from under the block, ahead or back: where to?</p>
          <div className={styles.row}>
            {exits.map((c) => (
              <button
                key={squareLabel(c)}
                type="button"
                className={exit && sameSquare(exit, c) ? styles.primary : undefined}
                onClick={() => setExit(c)}
              >
                {squareLabel(c)}
              </button>
            ))}
          </div>
        </>
      )}
      <p className={styles.hint}>Tap the body points the {hero} lost.</p>
      <div className={styles.numbers}>
        {DAMAGE_VALUES.map((n) => (
          <button
            key={n}
            type="button"
            disabled={exits.length > 0 && !exit}
            onClick={() => resolve(n)}
          >
            {n}
          </button>
        ))}
      </div>
    </section>
  )
}
