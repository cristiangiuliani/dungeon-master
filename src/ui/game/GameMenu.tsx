import { useState } from 'react'
import { squareLabel } from '../../engine/board/coords'
import { type GameState, isQuestOver, removableMonsters } from '../../engine/game/game'
import { dropText, heroName } from './labels'
import type { Picking } from './mapTaps'
import styles from '../Panel.module.css'

/** What is used a few times in a quest: the things left on the floor, the way out of a stuck game, leaving the game. */
export function GameMenu({
  state,
  onPick,
  onRestart,
  onExit,
}: {
  state: GameState
  onPick: (picking: Picking) => void
  onRestart: () => void
  onExit: () => void
}) {
  const [restarting, setRestarting] = useState(false)
  return (
    <>
      {state.droppedItems.length > 0 && (
        <section>
          <h3>On the floor</h3>
          {state.droppedItems.map((d) => (
            <p key={`${d.heroId}-${squareLabel(d.at)}`} className={styles.hint}>
              {dropText(d)} ({heroName(state, d.heroId)}&apos;s) on {squareLabel(d.at)}: a hero in the same room, or seeing it from the corridor, can
              pick it up.
            </p>
          ))}
        </section>
      )}
      {removableMonsters(state).length > 0 && !isQuestOver(state) && (
        <button type="button" onClick={() => onPick({ kind: 'removeMonster' })}>
          Remove a monster…
        </button>
      )}
      {restarting ? (
        <div className={styles.confirm}>
          <p>Restart the quest? This game will be lost.</p>
          <div className={styles.row}>
            <button type="button" className={styles.danger} onClick={onRestart}>
              Yes, restart
            </button>
            <button type="button" onClick={() => setRestarting(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.row}>
          <button type="button" onClick={() => setRestarting(true)}>
            Restart quest…
          </button>
          <button type="button" onClick={onExit}>
            Save and exit
          </button>
        </div>
      )}
    </>
  )
}
