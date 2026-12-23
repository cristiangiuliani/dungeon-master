import { useCallback, useEffect, useState } from 'react'
import { STANDARD_BOARD } from '../../data/board'
import { GENERATED_QUESTS } from '../../data/generatedQuests'
import { QUESTS } from '../../data/quests'
import { DEFAULT_RULES, QUEST_TYPES } from '../../data/rules'
import { db } from '../../db'
import type { SavedGame, SavedHero } from '../../db/database'
import { listGames } from '../../db/games'
import { listHeroes } from '../../db/heroes'
import { listQuests } from '../../db/quests'
import type { HeroSetup } from '../../engine/game/game'
import type { Quest } from '../../engine/quest/quest'
import { validateQuest } from '../../engine/quest/questValidation'
import { useGameStore } from '../../store/gameStore'
import { ChooseHeroes } from './ChooseHeroes'
import { ChooseQuest } from './ChooseQuest'
import styles from './Menu.module.css'
import { EMPTY_PARTY } from './partyChoice'
import { questGames } from './questGames'
import { useT } from '../../i18n/i18n'

/** A new game in two steps: the quest, then the heroes. */
export function NewGameScreen({ onBack }: { onBack: () => void }) {
  const t = useT()
  const startGame = useGameStore((s) => s.startGame)
  const openGame = useGameStore((s) => s.openGame)
  const [step, setStep] = useState<'quest' | 'heroes'>('quest')
  const [quest, setQuest] = useState<Quest | null>(null)
  const [party, setParty] = useState(EMPTY_PARTY)
  const [roster, setRoster] = useState<SavedHero[]>([])
  const [error, setError] = useState<string | null>(null)
  /** Read together, so the list does not change under the players' fingers. */
  const [saved, setSaved] = useState<{ quests: Quest[]; games: SavedGame[] } | null>(null)

  const reloadHeroes = useCallback(() => {
    listHeroes(db)
      .then(setRoster)
      .catch(() => setError(t.newGame.readHeroesFailed))
  }, [t])
  useEffect(reloadHeroes, [reloadHeroes])
  useEffect(() => {
    Promise.all([listQuests(db), listGames(db)])
      .then(([quests, games]) =>
        // Only quests ready to play: drafts with problems stay in the editor.
        setSaved({ quests: quests.map((s) => s.quest).filter((q) => validateQuest(STANDARD_BOARD, QUEST_TYPES, q).length === 0), games }),
      )
      .catch(() => {
        setSaved({ quests: [], games: [] })
        setError(t.newGame.readSavedFailed)
      })
  }, [t])
  useEffect(() => {
    // Recent browsers return a promise here, which React would take for a clean-up function.
    void window.scrollTo(0, 0)
  }, [step])

  const start = (heroes: HeroSetup[]) => {
    startGame({ board: STANDARD_BOARD, quest: quest!, rules: DEFAULT_RULES, heroes })
    // Closing the game later leads back to the saved games, not to this screen.
    onBack()
  }
  const resume = async (id: string) => {
    const problem = await openGame(id)
    if (problem) setError(problem === 'missing' ? t.home.gameMissing : t.home.gameTooOld)
    else onBack()
  }

  const onHeroes = step === 'heroes' && quest !== null
  return (
    <div className={styles.page}>
      <div className={`${styles.content} ${onHeroes ? styles.wide : ''}`}>
        <header className={styles.row}>
          <button type="button" onClick={onHeroes ? () => setStep('quest') : onBack}>
            {onHeroes ? t.newGame.toQuest : t.common.back}
          </button>
          <h1 className={`${styles.title} ${styles.grow}`}>{t.newGame.title}</h1>
          <ol className={styles.steps}>
            <li aria-current={onHeroes ? undefined : 'step'}>{t.newGame.stepQuest}</li>
            <li aria-current={onHeroes ? 'step' : undefined}>{t.newGame.stepHeroes}</li>
          </ol>
        </header>

        {error && <p className={styles.error}>{error}</p>}

        {onHeroes ? (
          <ChooseHeroes
            quest={quest}
            roster={roster}
            party={party}
            onParty={setParty}
            onRosterChange={reloadHeroes}
            onChangeQuest={() => setStep('quest')}
            onStart={start}
          />
        ) : (
          saved && (
            <ChooseQuest
              rows={[...saved.quests, ...GENERATED_QUESTS, ...QUESTS].map((q) => questGames(q, saved.games))}
              chosenId={quest?.id ?? null}
              onChoose={(q) => {
                setQuest(q)
                setStep('heroes')
              }}
              onContinue={resume}
            />
          )
        )}
      </div>
    </div>
  )
}
