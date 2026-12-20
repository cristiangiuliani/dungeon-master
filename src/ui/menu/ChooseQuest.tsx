import { useState } from 'react'
import type { SavedGame } from '../../db/database'
import type { Quest } from '../../engine/quest/quest'
import { Filters } from './Filters'
import styles from './Menu.module.css'
import { endedText, QUEST_FILTERS, type QuestFilter, type QuestGames, questDescription } from './questGames'

const day = (time: number) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const gameText = (g: SavedGame) => `Round ${g.summary.round} · ${g.setup.heroes.map((h) => h.name).join(', ')} · ${day(g.updatedAt)}`

/** First step of a new game: the quests ready to play, each with its saved games. */
export function ChooseQuest({
  rows,
  chosenId,
  onChoose,
  onContinue,
}: {
  rows: readonly QuestGames[]
  chosenId: string | null
  onChoose: (quest: Quest) => void
  onContinue: (gameId: string) => void
}) {
  const [filter, setFilter] = useState<QuestFilter>('all')
  const shown = rows.filter(QUEST_FILTERS.find((f) => f.id === filter)!.has)
  return (
    <>
      <Filters
        label="Show quests"
        filters={QUEST_FILTERS.map((f) => ({ id: f.id, name: f.name, count: rows.filter(f.has).length }))}
        chosen={filter}
        onChoose={setFilter}
      />
      {shown.length === 0 && <p className={styles.hint}>No quests here.</p>}
      <ul className={styles.list}>
        {shown.map((row) => (
          <QuestCard key={row.quest.id} row={row} chosen={row.quest.id === chosenId} onChoose={() => onChoose(row.quest)} onContinue={onContinue} />
        ))}
      </ul>
    </>
  )
}

function QuestCard({
  row: { quest, inProgress, ended },
  chosen,
  onChoose,
  onContinue,
}: {
  row: QuestGames
  chosen: boolean
  onChoose: () => void
  onContinue: (gameId: string) => void
}) {
  const [listing, setListing] = useState(false)
  const finished = endedText(ended)
  const several = inProgress.length > 1
  return (
    <li className={`${styles.card} ${chosen ? styles.itemSelected : ''}`}>
      <div className={styles.cardMain}>
        <div className={styles.cardText}>
          <h2 className={styles.cardTitle}>{quest.title}</h2>
          <p className={quest.description?.trim() ? undefined : styles.twoLines}>{questDescription(quest)}</p>
          {inProgress.length > 0 && (
            <p className={styles.meta}>
              <strong>{several ? `${inProgress.length} games in progress` : 'In progress'}</strong>
              {!several && ` · ${gameText(inProgress[0])}`}
            </p>
          )}
          {finished && (
            <p className={styles.meta}>
              {finished} · last on {day(ended[0].updatedAt)}
            </p>
          )}
          {inProgress.length === 0 && !finished && <p className={styles.meta}>Never played</p>}
        </div>
        <div className={styles.row}>
          {inProgress.length > 0 && (
            <button
              type="button"
              aria-expanded={several ? listing : undefined}
              onClick={() => (several ? setListing((l) => !l) : onContinue(inProgress[0].id))}
            >
              {several ? 'Continue…' : 'Continue'}
            </button>
          )}
          <button type="button" className={styles.primary} aria-label={`Choose ${quest.title}`} onClick={onChoose}>
            Choose
          </button>
        </div>
      </div>
      {several && listing && (
        <ul className={styles.list}>
          {inProgress.map((g) => (
            <li key={g.id} className={styles.item}>
              <span className={styles.grow}>{gameText(g)}</span>
              <button type="button" onClick={() => onContinue(g.id)}>
                Continue
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
