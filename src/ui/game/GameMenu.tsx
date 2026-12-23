import { useT } from '../../i18n/i18n'
import { LanguagePicker } from '../LanguagePicker'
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
  const t = useT()
  const [restarting, setRestarting] = useState(false)
  return (
    <>
      {state.droppedItems.length > 0 && (
        <section>
          <h3>{t.game.onTheFloor}</h3>
          {state.droppedItems.map((d) => (
            <p key={`${d.heroId}-${squareLabel(d.at)}`} className={styles.hint}>
              {t.gameMenu.onFloor(dropText(t, d), heroName(t, state, d.heroId), squareLabel(d.at))}
            </p>
          ))}
        </section>
      )}
      {removableMonsters(state).length > 0 && !isQuestOver(state) && (
        <button type="button" onClick={() => onPick({ kind: 'removeMonster' })}>
          {t.gameMenu.removeMonster}
        </button>
      )}
      {restarting ? (
        <div className={styles.confirm}>
          <p>{t.gameMenu.restartQuestion}</p>
          <div className={styles.row}>
            <button type="button" className={styles.danger} onClick={onRestart}>
              {t.gameMenu.yesRestart}
            </button>
            <button type="button" onClick={() => setRestarting(false)}>
              {t.common.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.row}>
          <button type="button" onClick={() => setRestarting(true)}>
            {t.gameMenu.restart}
          </button>
          <button type="button" onClick={onExit}>
            {t.gameMenu.saveAndExit}
          </button>
        </div>
      )}
      <LanguagePicker />
    </>
  )
}
