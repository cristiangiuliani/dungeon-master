import { squareLabel } from '../engine/coords'
import { type GameAction, type GameState, heroPhaseError, isQuestOver, objectiveItem } from '../engine/game'
import { exitSquares } from '../engine/quest'
import styles from './GamePanel.module.css'

/**
 * The quest's texts during play: the introduction to read aloud before the first action, the
 * objective with its state, the general notes and the notes already read.
 */
export function QuestInfo({ state, started, dispatch }: { state: GameState; started: boolean; dispatch: (a: GameAction) => void }) {
  const { quest } = state.setup
  const notesRead = (quest.notes ?? []).filter((n) => state.notesRead.has(n.id))
  const notesLeft = (quest.notes ?? []).filter((n) => !state.notesRead.has(n.id))
  const canConfirm =
    !state.objectiveDone && (!quest.objective || quest.objective.goal.kind === 'other') && heroPhaseError(state) === null
  const exit = exitSquares(quest)[0]

  return (
    <section>
      <h2>Quest</h2>
      {quest.intro &&
        (started ? (
          <details>
            <summary className={styles.meta}>Introduction</summary>
            <p className={styles.readAloud}>{quest.intro}</p>
          </details>
        ) : (
          <div className={styles.readAloudBox}>
            <h3>Read aloud</h3>
            <p className={styles.readAloud}>{quest.intro}</p>
          </div>
        ))}

      <p>
        <strong>Objective: </strong>
        {quest.objective?.text || 'not set'}{' '}
        {state.objectiveDone ? (
          <span className={styles.done}>Achieved. Leave by the {quest.exitDoor ? `exit door (${squareLabel(exit)})` : quest.exit ? `exit stairs (${squareLabel(exit)})` : quest.entranceDoor ? `entrance door (${squareLabel(exit)})` : 'stairs'}.</span>
        ) : (
          <span className={styles.hint}>Not achieved yet.</span>
        )}
      </p>
      {state.objectiveDone && !isQuestOver(state) && <ObjectiveItem state={state} />}
      {canConfirm && (
        <button type="button" onClick={() => dispatch({ type: 'confirmObjective' })}>
          The objective is achieved
        </button>
      )}

      {quest.generalNotes && (
        <p className={styles.hint}>
          <strong>Notes: </strong>
          {quest.generalNotes}
        </p>
      )}

      {notesRead.length > 0 && (
        <details>
          <summary className={styles.meta}>Notes read ({notesRead.map((n) => n.letter).join(', ')})</summary>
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
          <summary className={styles.meta}>Read a note by hand</summary>
          <p className={styles.hint}>For notes the quest says to read at a given moment the app cannot see.</p>
          <div className={styles.row}>
            {notesLeft.map((n) => (
              <button key={n.id} type="button" onClick={() => dispatch({ type: 'readNote', noteId: n.id })}>
                Note {n.letter}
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
  const item = objectiveItem(state)
  if (item === undefined) return null
  const carrier = state.heroes.find((h) => h.items.includes(item))
  const drop = state.droppedItems.find((d) => d.items.includes(item))
  const where = carrier
    ? carrier.left
      ? carrier.left === 'exit'
        ? `${carrier.name} took it out of the dungeon.`
        : `${carrier.name} took it back through the entrance: the quest can no longer be won.`
      : `${carrier.name} carries it.`
    : drop
      ? `It lies on ${squareLabel(drop.at)}: a hero must pick it up.`
      : 'No hero has it any more.'
  return (
    <p className={styles.hint}>
      To win, a hero must leave by the exit with: {item}. {where}
    </p>
  )
}

/** The end of the quest: victory, unfinished or defeat. */
export function QuestEnd({ state }: { state: GameState }) {
  const { quest } = state.setup
  const survivors = state.heroes.filter((h) => !h.dead)
  switch (state.phase) {
    case 'victory': {
      const each = Math.floor((quest.rewardGold ?? 0) / Math.max(1, survivors.length))
      return (
        <section className={styles.victory}>
          <h2>Quest completed!</h2>
          <p>{survivors.map((h) => h.name).join(', ')} made it out with the objective achieved.</p>
          {each > 0 && <p>Each surviving hero receives {each} gold as a reward.</p>}
        </section>
      )
    }
    case 'unfinished':
      return (
        <section className={styles.defeat}>
          <h2>Quest unfinished</h2>
          <p>
            {state.objectiveDone && objectiveItem(state) !== undefined
              ? `The heroes did not take this out through the exit: ${objectiveItem(state)}.`
              : 'The heroes left the dungeon without achieving the objective.'}
          </p>
        </section>
      )
    case 'defeat':
      return (
        <section className={styles.defeat}>
          <h2>Quest lost</h2>
          <p>All heroes have fallen.</p>
        </section>
      )
    default:
      return null
  }
}
