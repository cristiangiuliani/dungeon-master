import { useState } from 'react'
import type { SavedGame } from '../../db/database'
import type { Quest } from '../../engine/quest/quest'
import { Filters } from './Filters'
import styles from './Menu.module.css'
import { type Texts } from '../../i18n/en'
import { heroName, useT } from '../../i18n/i18n'
import { QuestFlag } from './QuestFlag'
import { endedText, QUEST_FILTERS, type QuestFilter, type QuestGames, questDescription } from './questGames'

const day = (t: Texts, time: number) => new Date(time).toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' })

const gameText = (t: Texts, g: SavedGame) =>
  `${t.games.round(g.summary.round)} · ${g.setup.heroes.map((h) => heroName(t, h.name)).join(', ')} · ${day(t, g.updatedAt)}`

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
  const t = useT()
  const [filter, setFilter] = useState<QuestFilter>('all')
  const shown = rows.filter(QUEST_FILTERS.find((f) => f.id === filter)!.has)
  return (
    <>
      <Filters
        label={t.chooseQuest.showQuests}
        filters={QUEST_FILTERS.map((f) => ({ id: f.id, name: f.name(t), count: rows.filter(f.has).length }))}
        chosen={filter}
        onChoose={setFilter}
      />
      {shown.length === 0 && <p className={styles.hint}>{t.chooseQuest.none}</p>}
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
  const t = useT()
  const [listing, setListing] = useState(false)
  const finished = endedText(t, ended)
  const several = inProgress.length > 1
  return (
    <li className={`${styles.card} ${chosen ? styles.itemSelected : ''}`}>
      <div className={styles.cardMain}>
        <div className={styles.cardText}>
          <h2 className={styles.cardTitle}>
            {quest.title} <QuestFlag language={quest.language} />
          </h2>
          <p className={quest.description?.trim() ? undefined : styles.twoLines}>{questDescription(quest)}</p>
          {inProgress.length > 0 && (
            <p className={styles.meta}>
              <strong>{several ? t.chooseQuest.gamesInProgress(inProgress.length) : t.chooseQuest.inProgress}</strong>
              {!several && ` · ${gameText(t, inProgress[0])}`}
            </p>
          )}
          {finished && (
            <p className={styles.meta}>
              {finished} · {t.chooseQuest.lastOn(day(t, ended[0].updatedAt))}
            </p>
          )}
          {inProgress.length === 0 && !finished && <p className={styles.meta}>{t.chooseQuest.neverPlayed}</p>}
        </div>
        <div className={styles.row}>
          {inProgress.length > 0 && (
            <button
              type="button"
              aria-expanded={several ? listing : undefined}
              onClick={() => (several ? setListing((l) => !l) : onContinue(inProgress[0].id))}
            >
              {several ? t.chooseQuest.continueMany : t.common.continue}
            </button>
          )}
          <button type="button" className={styles.primary} aria-label={t.chooseQuest.chooseQuest(quest.title)} onClick={onChoose}>
            {t.chooseQuest.choose}
          </button>
        </div>
      </div>
      {several && listing && (
        <ul className={styles.list}>
          {inProgress.map((g) => (
            <li key={g.id} className={styles.item}>
              <span className={styles.grow}>{gameText(t, g)}</span>
              <button type="button" onClick={() => onContinue(g.id)}>
                {t.common.continue}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
