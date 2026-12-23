import { heroName, itemName, useT } from '../../i18n/i18n'
import { squareLabel } from '../../engine/board/coords'
import { type GameAction, type GameState, heroPhaseError, isQuestOver, objectiveItem } from '../../engine/game/game'
import { exitSquares } from '../../engine/quest/quest'
import { rewardEach } from '../../engine/game/questFlow'
import styles from '../Panel.module.css'

/**
 * The quest's texts during play: the objective with its state, the introduction, the general notes
 * and the notes already read.
 */
export function QuestInfo({ state, dispatch }: { state: GameState; dispatch: (a: GameAction) => void }) {
  const t = useT()
  const { quest } = state.setup
  const notesRead = (quest.notes ?? []).filter((n) => state.notesRead.has(n.id))
  const notesLeft = (quest.notes ?? []).filter((n) => !state.notesRead.has(n.id))
  const canConfirm =
    !state.objectiveDone && (!quest.objective || quest.objective.goal.kind === 'other') && heroPhaseError(state) === null
  const exit = exitSquares(quest)[0]

  return (
    <section className={styles.column}>
      <p>
        <strong>{t.questInfo.objective}</strong>
        {quest.objective?.text || t.questInfo.notSet}{' '}
        {state.objectiveDone ? (
          <span className={styles.done}>
            {t.questInfo.achievedLeaveBy(
              quest.exitDoor
                ? t.questInfo.exitDoor(squareLabel(exit))
                : quest.exit
                  ? t.questInfo.exitStairs(squareLabel(exit))
                  : quest.entranceDoor
                    ? t.questInfo.entranceDoor(squareLabel(exit))
                    : t.questInfo.stairs,
            )}
          </span>
        ) : (
          <span className={styles.hint}>{t.questInfo.notAchieved}</span>
        )}
      </p>
      {state.objectiveDone && !isQuestOver(state) && <ObjectiveItem state={state} />}
      {canConfirm && (
        <button type="button" onClick={() => dispatch({ type: 'confirmObjective' })}>
          {t.questInfo.confirm}
        </button>
      )}

      {quest.intro && (
        <details open>
          <summary className={styles.meta}>{t.questInfo.introduction}</summary>
          <p className={styles.readAloud}>{quest.intro}</p>
        </details>
      )}

      {quest.generalNotes && (
        <p className={styles.hint}>
          <strong>{t.questInfo.notes}</strong>
          {quest.generalNotes}
        </p>
      )}

      {notesRead.length > 0 && (
        <details>
          <summary className={styles.meta}>{t.questInfo.notesRead(notesRead.map((n) => n.letter).join(', '))}</summary>
          <ul className={styles.notes}>
            {notesRead.map((n) => (
              <li key={n.id}>
                <strong>{n.letter}.</strong> {n.text}
              </li>
            ))}
          </ul>
        </details>
      )}

      {notesLeft.length > 0 && !isQuestOver(state) && (
        <details>
          <summary className={styles.meta}>{t.questInfo.readByHand}</summary>
          <p className={styles.hint}>{t.questInfo.readByHandHint}</p>
          <div className={styles.row}>
            {notesLeft.map((n) => (
              <button key={n.id} type="button" onClick={() => dispatch({ type: 'readNote', noteId: n.id })}>
                {t.questInfo.note(n.letter)}
              </button>
            ))}
          </div>
        </details>
      )}
    </section>
  )
}

/** Where the objective's treasure is: the quest is won only if a hero takes it out through the exit. */
function ObjectiveItem({ state }: { state: GameState }) {
  const t = useT()
  const item = objectiveItem(state)
  if (item === undefined) return null
  const carrier = state.heroes.find((h) => h.items.includes(item))
  const drop = state.droppedItems.find((d) => d.items.includes(item))
  const name = carrier && heroName(t, carrier.name)
  const where = carrier
    ? carrier.left
      ? carrier.left === 'exit'
        ? t.questInfo.tookOut(name!)
        : t.questInfo.tookBack(name!)
      : t.questInfo.carries(name!)
    : drop
      ? t.questInfo.liesOn(squareLabel(drop.at))
      : t.questInfo.nobodyHasIt
  return <p className={styles.hint}>{t.questInfo.toWin(itemName(t, item), where)}</p>
}

/** The end of the quest: victory, unfinished or defeat, and what to do next. */
export function QuestEnd({ state, onHome, onPlayAgain }: { state: GameState; onHome: () => void; onPlayAgain: () => void }) {
  const t = useT()
  const survivors = state.heroes.filter((h) => !h.dead)
  const each = rewardEach(state)
  return (
    <>
      {state.phase === 'victory' && <p>{t.questInfo.madeItOut(survivors.map((h) => heroName(t, h.name)).join(', '))}</p>}
      {each > 0 && <p>{t.questInfo.reward(each)}</p>}
      {state.phase === 'unfinished' && (
        <p>
          {state.objectiveDone && objectiveItem(state) !== undefined
            ? t.questInfo.notTakenOut(itemName(t, objectiveItem(state)!))
            : t.questInfo.leftWithout}
        </p>
      )}
      {state.phase === 'defeat' && <p>{t.questInfo.allFallen}</p>}
      <button type="button" className={styles.primary} onClick={onHome}>
        {t.questInfo.backHome}
      </button>
      <button type="button" onClick={onPlayAgain}>
        {t.questInfo.playAgain}
      </button>
    </>
  )
}
